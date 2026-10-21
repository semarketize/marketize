import { z } from 'zod';
import { modelosDaTarefa, type Tarefa } from './modelo';
import {
  aPartirDaPessoa,
  type Consumo,
  type Fala,
  type Modelo,
  type PedidoAoModelo,
  type RespostaDoModelo,
} from './porta';

/**
 * O adaptador do OpenRouter — ADR-0019.
 *
 * O OpenRouter fala o formato de chat da OpenAI e repassa para o fornecedor de
 * cada modelo. Este arquivo garante, em toda chamada, as três condições do
 * ADR-0019 §3:
 *
 * 1. **`require_parameters: true`**: o pedido só vai para quem garante a
 *    saída estruturada, em vez de cair num fornecedor que ignora o formato.
 * 2. **`data_collection: 'deny'`**: só fornecedor que não guarda nem treina
 *    com a conversa. Ela tem dado pessoal (LGPD).
 * 3. **A lista `models`**: se o principal falhar, o OpenRouter tenta a
 *    reserva, e cobra o que respondeu.
 *
 * Usa `fetch` direto, sem SDK: o protocolo é um POST com JSON, e uma
 * dependência a mais seria superfície sem ganho.
 */
export type ConfiguracaoDoOpenRouter = {
  chave: string;
  /** Os modelos de cada tarefa. O padrão lê a tabela e as variáveis de ambiente. */
  modelos?: (tarefa: Tarefa) => string[];
  /** Injetável para teste. */
  buscar?: typeof fetch;
  agora?: () => number;
};

const ENDERECO = 'https://openrouter.ai/api/v1/chat/completions';

export function modeloOpenRouter(configuracao: ConfiguracaoDoOpenRouter): Modelo {
  const buscar = configuracao.buscar ?? fetch;
  const agora = configuracao.agora ?? (() => Date.now());
  const modelos = configuracao.modelos ?? ((tarefa: Tarefa) => modelosDaTarefa(tarefa));

  return {
    async gerar<T>(pedido: PedidoAoModelo<T>): Promise<RespostaDoModelo<T>> {
      const inicio = agora();
      const lista = modelos(pedido.agente);

      let resposta: Response;
      try {
        resposta = await buscar(ENDERECO, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${configuracao.chave}`,
            'Content-Type': 'application/json',
            // Identifica o app no painel do OpenRouter; não tem efeito na resposta.
            'HTTP-Referer': 'https://app.semarketize.com',
            'X-Title': 'Marketize',
          },
          body: JSON.stringify(corpoDoPedido(pedido, lista)),
        });
      } catch (erro) {
        return falhaDeRede(pedido.agente, erro);
      }

      const texto = await resposta.text();
      if (!resposta.ok) {
        // O corpo do erro do OpenRouter nomeia a causa (crédito acabou, chave
        // inválida, nenhum fornecedor aceita os parâmetros) e é o que torna o
        // log acionável. A conversa da pessoa não vai junto.
        const detalhe = `${String(resposta.status)} ${texto.slice(0, 300)}`;
        console.error(`[agente:${pedido.agente}] o OpenRouter recusou: ${detalhe}`);
        return { tipo: 'falhou', motivo: 'erro', detalhe };
      }

      return interpretar(pedido, texto, inicio, agora());
    },
  };
}

/** O corpo do POST. Exportado para o teste conferir a forma sem rede. */
export function corpoDoPedido<T>(pedido: PedidoAoModelo<T>, modelos: string[]) {
  // O cache explícito é dos modelos da Anthropic; nos outros ele é automático
  // e a marca é ignorada — mas mandar só onde vale mantém o pedido limpo.
  const daAnthropic = modelos[0]?.startsWith('anthropic/') ?? false;

  return {
    models: modelos,
    max_tokens: pedido.maxTokens,
    // O mesmo vocabulário da porta; o OpenRouter traduz para cada fornecedor.
    reasoning: { effort: pedido.esforco },
    messages: [
      {
        role: 'system',
        content: [
          {
            type: 'text',
            text: pedido.sistemaEstavel,
            ...(daAnthropic ? { cache_control: { type: 'ephemeral' } } : {}),
          },
          { type: 'text', text: pedido.sistemaVariavel },
        ],
      },
      ...comAudioNaUltima(aPartirDaPessoa(pedido.falas), pedido.audio),
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'saida', strict: true, schema: schemaEstrito(pedido.saida) },
    },
    provider: { require_parameters: true, data_collection: 'deny' },
    usage: { include: true },
  };
}

/**
 * O JSON Schema no formato estrito: todo objeto fecha as chaves extras e
 * exige todas as que declara. Nulo continua permitido onde o `zod` permite —
 * é assim que o modelo diz "a mensagem não falou disso".
 */
export function schemaEstrito(schema: z.ZodType): Record<string, unknown> {
  const bruto = z.toJSONSchema(schema) as Record<string, unknown>;
  delete bruto['$schema'];
  return fechar(bruto) as Record<string, unknown>;
}

function fechar(no: unknown): unknown {
  if (Array.isArray(no)) return no.map(fechar);
  if (typeof no !== 'object' || no === null) return no;

  const objeto = Object.fromEntries(
    Object.entries(no as Record<string, unknown>).map(([chave, valor]) => [chave, fechar(valor)]),
  );
  if (objeto['type'] === 'object' && typeof objeto['properties'] === 'object') {
    objeto['additionalProperties'] = false;
    objeto['required'] = Object.keys(objeto['properties'] as object);
  }
  return objeto;
}

type RespostaDoOpenRouter = {
  model?: string;
  choices?: {
    finish_reason?: string | null;
    message?: { content?: string | null; refusal?: string | null };
  }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    cost?: number;
    prompt_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number };
  };
};

function interpretar<T>(
  pedido: PedidoAoModelo<T>,
  texto: string,
  inicio: number,
  fim: number,
): RespostaDoModelo<T> {
  let json: RespostaDoOpenRouter;
  try {
    json = JSON.parse(texto) as RespostaDoOpenRouter;
  } catch {
    return { tipo: 'falhou', motivo: 'erro', detalhe: 'resposta do OpenRouter não é JSON' };
  }

  const uso = json.usage ?? {};
  const lidos = uso.prompt_tokens_details?.cached_tokens ?? 0;
  const escritos = uso.prompt_tokens_details?.cache_write_tokens ?? 0;
  // `prompt_tokens` inclui o que veio do cache. A porta separa os dois, como
  // a Anthropic faz — senão o custo estimado contaria o cache a preço cheio.
  const consumo: Consumo = {
    modelo: json.model ?? 'desconhecido',
    tokensDeEntrada: Math.max(0, (uso.prompt_tokens ?? 0) - lidos - escritos),
    tokensDeCacheLidos: lidos,
    tokensDeCacheEscritos: escritos,
    tokensDeSaida: uso.completion_tokens ?? 0,
    milissegundos: fim - inicio,
    ...(uso.cost === undefined ? {} : { custoEmDolar: uso.cost }),
  };

  const escolha = json.choices?.[0];
  registrar(pedido.agente, escolha?.finish_reason ?? null, consumo);

  if (escolha === undefined) {
    return { tipo: 'falhou', motivo: 'erro', consumo, detalhe: 'sem resposta' };
  }
  if (escolha.finish_reason === 'content_filter' || (escolha.message?.refusal ?? '') !== '') {
    return { tipo: 'falhou', motivo: 'recusa', consumo };
  }
  if (escolha.finish_reason === 'length') {
    return { tipo: 'falhou', motivo: 'cortada', consumo };
  }

  let saida: unknown;
  try {
    saida = JSON.parse(escolha.message?.content ?? '');
  } catch {
    return { tipo: 'falhou', motivo: 'fora_do_formato', consumo, detalhe: 'conteúdo não é JSON' };
  }

  const conferida = pedido.saida.safeParse(saida);
  if (!conferida.success) {
    return { tipo: 'falhou', motivo: 'fora_do_formato', consumo, detalhe: conferida.error.message };
  }

  return { tipo: 'ok', saida: conferida.data, consumo };
}

function falhaDeRede<T>(agente: Tarefa, erro: unknown): RespostaDoModelo<T> {
  const detalhe = erro instanceof Error ? erro.message : String(erro);
  console.error(`[agente:${agente}] a chamada ao OpenRouter falhou: ${detalhe}`);
  return { tipo: 'falhou', motivo: 'erro', detalhe };
}

/** Uma linha de JSON por chamada — o monitoramento do AI-SPEC §7. */
function registrar(agente: Tarefa, parada: string | null, consumo: Consumo): void {
  console.log(
    JSON.stringify({
      evento: 'chamada_ao_modelo',
      provedor: 'openrouter',
      agente,
      modelo: consumo.modelo,
      parada,
      entrada: consumo.tokensDeEntrada,
      cacheLido: consumo.tokensDeCacheLidos,
      cacheEscrito: consumo.tokensDeCacheEscritos,
      saida: consumo.tokensDeSaida,
      custo: consumo.custoEmDolar,
      ms: consumo.milissegundos,
    }),
  );
}

/**
 * As falas em formato de mensagem, com o áudio pendurado na última da pessoa.
 *
 * **Na última, e não numa mensagem própria.** O áudio *é* a fala dela: posto
 * separado, o modelo recebe duas mensagens da pessoa seguidas e passa a tratar
 * o texto como contexto de um áudio sem contexto. Juntos, a legenda (quando
 * existe) e a voz chegam como uma coisa só.
 *
 * Fala sem áudio continua com `content` em texto puro, e não em lista de uma
 * parte: é o formato que todos os fornecedores aceitam, e mudá-lo para todo
 * mundo por causa de um caso seria arriscar o roteamento da conversa inteira.
 */
function comAudioNaUltima(
  falas: Fala[],
  audio: { base64: string; formato: string } | undefined,
): { role: string; content: unknown }[] {
  const ultimaDaPessoa =
    audio === undefined ? -1 : falas.findLastIndex((f) => f.papel === 'pessoa');

  return falas.map((fala, indice) => {
    const role = fala.papel === 'pessoa' ? 'user' : 'assistant';
    if (indice !== ultimaDaPessoa || audio === undefined) return { role, content: fala.texto };

    return {
      role,
      content: [
        ...(fala.texto.trim() === '' ? [] : [{ type: 'text', text: fala.texto }]),
        { type: 'input_audio', input_audio: { data: audio.base64, format: audio.formato } },
      ],
    };
  });
}
