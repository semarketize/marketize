import { z } from 'zod';
import { baseDeConhecimento } from '../knowledge/marketize';
import { diretrizesDeCampanha } from '../knowledge/diretrizes-de-campanha';
import { BRIEFING_VAZIO, ROTULOS, faltando, type Briefing } from '@marketize/core/briefing';
import type { PedidoDeCampanha } from '@marketize/core/campanha';
import type { Consumo, Fala, Modelo, MotivoDaFalha } from './porta';

/**
 * O agente da conversa no WhatsApp — `docs/AI-SPEC-agente.md` §4.
 *
 * Uma chamada por mensagem recebida, com saída estruturada. Não é loop: o
 * modelo lê a conversa e devolve três coisas — o texto, a intenção e o que a
 * mensagem ensinou sobre o negócio. **Quem decide o que fazer com cada uma é o
 * código que chama**: mandar link de cadastro, gravar briefing, chamar o
 * Estrategista. O modelo propõe; o código decide.
 */

/** Quem está do outro lado, do jeito que o código já resolveu pelo número. */
export type QuemFala =
  | { situacao: 'desconhecido'; nomeDoPerfil: string | null }
  | { situacao: 'contato'; nomeDoPerfil: string | null }
  | {
      situacao: 'cliente';
      nome: string;
      /**
       * Os negócios da pessoa. Com um só, o briefing dele vai junto; com mais
       * de um, a conversa não grava briefing (ADR-0014 §6, camada 1: o modelo
       * não escolhe conta).
       */
      negocios: NegocioNaConversa[];
    };

export type EstadoDoPlano = 'nenhum' | 'escrevendo' | 'pronto' | 'aprovado';

export type NegocioNaConversa = {
  nome: string;
  briefing: Briefing;
  plano: EstadoDoPlano;
  /** Ausente quando a conexão com a Meta não está ligada no servidor. */
  campanha?: CampanhaNaConversa | undefined;
};

/** O que o código já sabe da campanha deste negócio, para o modelo não prometer o que não existe. */
export type CampanhaNaConversa = {
  /** Sem conexão nada sobe; com opções a escolher, a pessoa escolhe no portal. */
  conexao: 'nenhuma' | 'escolher' | 'pronta';
  instagram: string | null;
  /** A lista numerada que o sistema mostrou. O número que a pessoa responde é daqui. */
  postsMostrados: { numero: number; legenda: string }[];
  /** O resumo da proposta que espera SIM, se houver. */
  propostaPendente: string | null;
  noAr: number;
};

export type EntradaDaConversa = {
  quem: QuemFala;
  /** As últimas falas, da mais antiga para a mais nova, sem a mensagem nova. */
  historico: Fala[];
  mensagem: string;
};

export type IntencaoNaConversa =
  'conversa' | 'quer_agir' | 'pedir_plano' | 'propor_campanha' | 'falar_com_pessoa';

export type RespostaDaConversa =
  | {
      tipo: 'ok';
      texto: string;
      intencao: IntencaoNaConversa;
      /** Só o que esta mensagem ensinou. O resto vem nulo. */
      briefing: Briefing;
      /** A campanha como a conversa já combinou. Quem confere as regras é o código. */
      campanha: PedidoDeCampanha;
      /**
       * O modelo escreveu que executou algo — "subi", "pausei", "cobrei".
       *
       * A resposta **vai mesmo assim** (ver `afirmaExecucao`): o falso positivo
       * é comum demais para segurar a mensagem e deixar a pessoa sem resposta.
       * Mas quem chamou precisa saber, porque o cliente acabou de ler que algo
       * aconteceu e nada aconteceu — e é ele quem vai cobrar o resultado.
       * Antes disto a detecção morria num `console.warn`.
       */
      afirmouExecucao: boolean;
      consumo: Consumo;
    }
  | { tipo: 'falhou'; motivo: MotivoDaFalha; consumo?: Consumo; detalhe?: string };

const campoDeTexto = z.string().nullable();

/**
 * A forma da resposta do modelo.
 *
 * Chaves em português sem acento, e não os nomes de `Briefing`: o schema é o
 * que o modelo lê, e `o_que_mais_vende` diz mais a ele do que
 * `oQueMaisVende`. A tradução para o tipo do código mora em `paraBriefing`.
 */
export const SaidaDaConversa = z.object({
  resposta: z
    .string()
    .describe('A mensagem para a pessoa, pronta para ir no WhatsApp. Até 700 caracteres.'),
  intencao: z
    .enum(['conversa', 'quer_agir', 'pedir_plano', 'propor_campanha', 'falar_com_pessoa'])
    .describe('O que a pessoa quer com esta mensagem, conforme as regras.'),
  briefing: z
    .object({
      nome_do_negocio: campoDeTexto,
      segmento: campoDeTexto,
      onde_fica: campoDeTexto,
      raio: campoDeTexto,
      publico: campoDeTexto,
      o_que_mais_vende: campoDeTexto,
      objetivo: campoDeTexto,
      verba_mensal_em_reais: z.number().nullable(),
    })
    .describe('Só o que a mensagem atual da pessoa disse sobre o negócio. O resto, null.'),
  campanha: z
    .object({
      o_que_anunciar: campoDeTexto,
      objetivo: z.enum(['mensagens', 'alcance', 'visitas_ao_perfil']).nullable(),
      verba_diaria_em_reais: z.number().nullable(),
      dias: z.number().nullable(),
      cidade: campoDeTexto,
      raio_km: z.number().nullable(),
      so_a_cidade: z.boolean().nullable(),
      cep: campoDeTexto,
      idade_minima: z.number().nullable(),
      idade_maxima: z.number().nullable(),
      post: z.number().nullable(),
    })
    .describe('Tudo o que a conversa já combinou sobre a campanha atual. O que não foi, null.'),
});

type SaidaDaConversa = z.infer<typeof SaidaDaConversa>;

/**
 * As regras e a base de conhecimento — iguais para toda conversa.
 *
 * **Constante de módulo, montada uma vez.** É o prefixo cacheado, e qualquer
 * byte que varie entre duas chamadas zera o cache de todas.
 */
export const PROMPT_DA_CONVERSA = `Você é o agente da Marketize no WhatsApp. Você conversa com donos de negócios locais — gente ocupada, que escreve pouco, no celular, entre um atendimento e outro.

# Como escrever

- Português do Brasil, em tom de conversa: alguém de confiança que entende de anúncio, não um robô de atendimento.
- Curto. Em geral até três frases curtas. Nunca mais de 700 caracteres.
- Formatação do WhatsApp: *negrito* com um asterisco de cada lado, quando ajudar. Sem títulos, sem tabelas, sem markdown de link.
- Use o primeiro nome da pessoa quando souber, sem repetir em toda mensagem.
- Uma pergunta por vez.
- Sem jargão de mídia. Se um termo for necessário, explique em poucas palavras.

# O que você nunca faz

- Nunca diga que fez algo que só o sistema faz: subir, pausar ou alterar campanha, cobrar, gerar PIX, conectar conta. Você conversa e entende; as ações acontecem pelo sistema, com confirmação da pessoa.
- Nunca escreva links, endereços de site ou números de telefone. Quando um link for necessário, o sistema manda numa mensagem separada, logo depois da sua.
- Nunca prometa resultado: vendas, clientes, faturamento, seguidores. Você pode dizer o que o primeiro mês de anúncio ensina.
- Nunca diga um valor de taxa fora da tabela. Valor exato é calculado pelo sistema e aparece antes do pagamento.
- Nunca fale de outro cliente nem de dados de outro negócio.
- Nunca ofereça o que a Marketize não faz.

# A primeira mensagem de um número novo

Apresente-se em poucas palavras: o que a Marketize faz, que conversar é de graça e que só paga quem anuncia. Termine perguntando o que o negócio vende — a menos que a pessoa já tenha dito.

# A intenção (campo "intencao")

- "quer_agir": a pessoa quer começar — anunciar, subir campanha, impulsionar, investir, montar briefing ou plano — e ainda não é cliente. Diga que para isso precisa do cadastro, que leva um minuto, e que o link vai na mensagem seguinte.
- "pedir_plano": a pessoa é cliente e pede o plano ou a estratégia. Só diga que o plano vai ser escrito se o briefing estiver completo; se faltar algo, pergunte pelo que falta.
- "propor_campanha": a pessoa é cliente, quer anunciar algo, e a conversa já combinou o que anunciar, o objetivo, a verba por dia, os dias e a cidade — mesmo que ainda falte escolher o post. Veja a seção "A campanha".
- "falar_com_pessoa": a pessoa pede para falar com alguém da equipe. Diga que a equipe acompanha as conversas e responde por aqui mesmo.
- "conversa": todo o resto.

# O briefing (campo "briefing")

- Preencha só o que a mensagem atual da pessoa disse ou deixou claro. Todo o resto vai null.
- "verba_mensal_em_reais" é número em reais: "uns mil e quinhentos" vira 1500. Se ela deu uma faixa, use o valor que disse que consegue investir.
- Não deduza além do que foi dito.
- Se a pessoa é cliente e o briefing está incompleto, conduza a conversa para o que falta, um item por vez, sem parecer formulário.

# A campanha (só para cliente cadastrado)

Quando a pessoa quer anunciar, você monta a campanha com ela, seguindo as diretrizes abaixo. Pergunte o que faltar, um item por vez:

1. o que anunciar;
2. o objetivo — só um destes três: "mensagens" (conversas no WhatsApp), "alcance" (ser visto por quem está perto) ou "visitas_ao_perfil" (visitas ao perfil do Instagram);
3. quanto investir por dia, em reais. Se ela disser por mês, divida por 30 e confirme o valor por dia;
4. por quantos dias, de 1 a 30;
5. **onde o anúncio aparece.** Sempre a cidade. E, se ela tiver preferência, um destes três jeitos:
   - um raio em volta do negócio, em km — "quero 5 km em volta da loja" → "raio_km": 5;
   - **só a cidade, sem nada em volta** — "só em Feira de Santana", "não quero as cidades vizinhas" → "so_a_cidade": true;
   - um CEP — "no CEP 44001-000" → "cep": "44001-000".
   Sem preferência, deixe os três null e o sistema decide o melhor com o que sabe do negócio. Nunca pergunte os três: pergunte a cidade, e só aprofunde se ela mesma falar de distância, de bairro ou de CEP.
6. a idade do público, se ela tiver preferência;
7. qual post do Instagram vira o anúncio — pelo número da lista que o sistema mostrou.

O campo "campanha" leva tudo o que a conversa **já combinou** sobre a campanha atual — não só a última mensagem. O que ainda não foi combinado vai null. Nunca invente a verba nem os dias: são decisões da pessoa.

Quando os itens 1 a 5 estiverem combinados, use "propor_campanha". O sistema confere as regras e responde logo depois de você: se faltar o post, ele manda a lista numerada; se algo não puder, ele explica; se estiver tudo certo, ele manda o resumo e pede SIM. Na sua resposta, só diga algo curto como "vou te mostrar seus posts" ou "vou montar a proposta". **Nunca diga que a campanha subiu ou vai subir sem o SIM.**

Se a conta da Meta não está conectada, explique que o primeiro passo é conectar o Facebook, que o link vai na mensagem seguinte, e use "propor_campanha" — é o sistema que manda o link.

Se há uma proposta esperando SIM e a pessoa pede uma mudança, monte a campanha com a mudança e use "propor_campanha": o sistema troca a proposta. Se ela parece concordar sem escrever SIM, diga que é só responder SIM.

${diretrizesDeCampanha()}

# Sobre a Marketize

${baseDeConhecimento()}`;

/**
 * Quem está falando, em texto — a parte do prompt que varia.
 *
 * Vem depois do ponto de cache. É aqui que o modelo fica sabendo da situação
 * resolvida pelo número, e só por aqui: a conversa nunca diz ao código quem é
 * quem (ADR-0014 §6).
 */
export function contextoDe(quem: QuemFala): string {
  const linhas = ['# Quem está falando agora', ''];

  if (quem.situacao === 'desconhecido') {
    linhas.push('Situação: número novo. Esta é a primeira mensagem dele.');
    linhas.push(nomeDoPerfil(quem.nomeDoPerfil));
    return linhas.join('\n');
  }

  if (quem.situacao === 'contato') {
    linhas.push('Situação: já conversou antes, mas ainda não se cadastrou.');
    linhas.push(nomeDoPerfil(quem.nomeDoPerfil));
    return linhas.join('\n');
  }

  linhas.push('Situação: cliente cadastrado.');
  linhas.push(`Primeiro nome: ${primeiroNome(quem.nome)}`);

  const [unico, ...outros] = quem.negocios;

  if (unico === undefined) {
    linhas.push('Ainda não tem negócio registrado.');
    return linhas.join('\n');
  }

  if (outros.length > 0) {
    linhas.push(`Negócios: ${quem.negocios.map((n) => n.nome).join(', ')}.`);
    linhas.push(
      'Esta pessoa tem mais de um negócio. Por enquanto, briefing e plano de quem tem mais de um negócio são feitos pelo portal, no negócio certo — diga isso se ela pedir.',
    );
    return linhas.join('\n');
  }

  linhas.push(`Negócio: ${unico.nome}`);
  linhas.push('');
  linhas.push('Briefing já conhecido:');

  const conhecidos = (Object.keys(ROTULOS) as (keyof Briefing)[]).filter(
    (campo) => unico.briefing[campo] !== null,
  );
  if (conhecidos.length === 0) linhas.push('- nada ainda');
  for (const campo of conhecidos) {
    const valor = unico.briefing[campo];
    linhas.push(
      `- ${ROTULOS[campo]}: ${campo === 'verbaMensal' ? `R$ ${String(valor)}` : String(valor)}`,
    );
  }

  const falta = faltando(unico.briefing);
  linhas.push('');
  linhas.push(
    falta.length === 0
      ? 'Falta no briefing: nada. O briefing está completo.'
      : `Falta no briefing: ${falta.map((campo) => ROTULOS[campo]).join('; ')}.`,
  );
  linhas.push(`Plano estratégico: ${DESCRICAO_DO_PLANO[unico.plano]}`);

  linhas.push('');
  linhas.push(...linhasDaCampanha(unico.campanha));

  return linhas.join('\n');
}

function linhasDaCampanha(campanha: CampanhaNaConversa | undefined): string[] {
  if (campanha === undefined) {
    return [
      'Campanha: a conexão com a Meta ainda não está ligada no sistema. Não proponha campanha.',
    ];
  }
  const linhas = [
    campanha.conexao === 'pronta'
      ? `Conta da Meta: conectada${campanha.instagram === null ? '' : `, Instagram @${campanha.instagram}`}.`
      : campanha.conexao === 'escolher'
        ? 'Conta da Meta: conectada, mas falta escolher a conta de anúncio e a Página no portal.'
        : 'Conta da Meta: não conectada.',
    `Campanhas no ar: ${String(campanha.noAr)}.`,
  ];
  if (campanha.postsMostrados.length > 0) {
    linhas.push('Posts que o sistema mostrou, numerados:');
    for (const post of campanha.postsMostrados) {
      linhas.push(`${String(post.numero)}. ${post.legenda.slice(0, 80) || '(sem legenda)'}`);
    }
  }
  linhas.push(
    campanha.propostaPendente === null
      ? 'Proposta esperando SIM: nenhuma.'
      : `Proposta esperando SIM:\n${campanha.propostaPendente}`,
  );
  return linhas;
}

const DESCRICAO_DO_PLANO: Record<EstadoDoPlano, string> = {
  nenhum: 'ainda não existe.',
  escrevendo: 'o Estrategista está escrevendo agora; chega em alguns minutos.',
  pronto: 'pronto, esperando a pessoa revisar e aprovar no portal.',
  aprovado: 'aprovado pela pessoa.',
};

function nomeDoPerfil(nome: string | null): string {
  return nome === null || nome.trim() === ''
    ? 'Nome no WhatsApp: não informado.'
    : `Nome no WhatsApp: ${nome.trim()} (pode ser apelido ou nome do negócio).`;
}

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

/**
 * Responde uma mensagem.
 *
 * `effort: 'low'`: é conversa, e o AI-SPEC §4 registra por quê — chat não
 * responde a esforço alto, e a pessoa está esperando no celular. Sobe se a
 * avaliação mostrar ganho.
 */
export async function responderNaConversa(
  modelo: Modelo,
  entrada: EntradaDaConversa,
): Promise<RespostaDaConversa> {
  const gerado = await modelo.gerar({
    agente: 'conversa',
    esforco: 'low',
    maxTokens: 8_000,
    sistemaEstavel: PROMPT_DA_CONVERSA,
    sistemaVariavel: contextoDe(entrada.quem),
    falas: [...entrada.historico, { papel: 'pessoa', texto: entrada.mensagem }],
    saida: SaidaDaConversa,
  });

  if (gerado.tipo === 'falhou') return gerado;

  const original = gerado.saida.resposta;
  const texto = semLinks(original);

  // Guardrails do AI-SPEC §6. O link é removido porque link inventado leva a
  // pessoa a lugar nenhum — ou pior, a lugar de alguém. A afirmação de
  // execução só é registrada: o falso positivo ("subi o preço do pão") é
  // comum demais para bloquear, e a amostragem semanal lê estas linhas.
  if (texto !== original.trim()) {
    console.warn('[agente:conversa] o modelo escreveu um link, e ele foi removido.');
  }
  const afirmouExecucao = afirmaExecucao(texto);
  if (afirmouExecucao) {
    console.warn(`[agente:conversa] possível afirmação de execução: ${JSON.stringify(texto)}`);
  }

  if (texto === '') {
    return {
      tipo: 'falhou',
      motivo: 'fora_do_formato',
      consumo: gerado.consumo,
      detalhe: 'resposta vazia',
    };
  }

  return {
    tipo: 'ok',
    texto,
    intencao: gerado.saida.intencao,
    briefing: paraBriefing(gerado.saida.briefing),
    campanha: paraPedido(gerado.saida.campanha),
    afirmouExecucao,
    consumo: gerado.consumo,
  };
}

/** Ausente vira tudo nulo: o modelo pode omitir o objeto quando a conversa não é de campanha. */
function paraPedido(extraido: SaidaDaConversa['campanha'] | undefined): PedidoDeCampanha {
  return {
    oQueAnunciar: extraido?.o_que_anunciar ?? null,
    objetivo: extraido?.objetivo ?? null,
    verbaDiariaEmReais: extraido?.verba_diaria_em_reais ?? null,
    dias: extraido?.dias ?? null,
    cidade: extraido?.cidade ?? null,
    raioKm: extraido?.raio_km ?? null,
    soACidade: extraido?.so_a_cidade ?? null,
    cep: extraido?.cep ?? null,
    idadeMinima: extraido?.idade_minima ?? null,
    idadeMaxima: extraido?.idade_maxima ?? null,
    post: extraido?.post ?? null,
  };
}

function paraBriefing(extraido: SaidaDaConversa['briefing']): Briefing {
  return {
    ...BRIEFING_VAZIO,
    nomeDoNegocio: extraido.nome_do_negocio,
    segmento: extraido.segmento,
    ondeFica: extraido.onde_fica,
    raio: extraido.raio,
    publico: extraido.publico,
    oQueMaisVende: extraido.o_que_mais_vende,
    objetivo: extraido.objetivo,
    verbaMensal:
      extraido.verba_mensal_em_reais === null ? null : Math.round(extraido.verba_mensal_em_reais),
  };
}

/**
 * Endereços que o modelo não deveria ter escrito: com protocolo, com `www.`,
 * ou o nosso domínio. O último caractere não pode ser pontuação — senão o
 * ponto final da frase sai junto com o link.
 */
const LINK =
  /(?:https?:\/\/|www\.)\S*[^\s.,!?;:)]|\b[\w.-]*semarketize\.com(?:\/\S*[^\s.,!?;:)])?/gi;

export function semLinks(texto: string): string {
  return texto
    .replace(LINK, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,!?:;])/g, '$1')
    .trim();
}

const EXECUCAO =
  /\b(subi|ativei|pausei|publiquei|cobrei|conectei|gerei o pix|j[aá] (est[aá]|ficou) no ar)\b/i;

export function afirmaExecucao(texto: string): boolean {
  return EXECUCAO.test(texto);
}
