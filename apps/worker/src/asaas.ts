import { eventoDe, tokenConfere, type EventoDePagamento } from '@marketize/pagamento';
import { enviarTexto, type ConfiguracaoDeEnvio } from '@marketize/whatsapp';
import type { CobrancaLida } from '@marketize/db';

/**
 * O webhook de pagamento — ADR-0018.
 *
 * **Esta é a única porta por onde dinheiro confirmado entra.** O invariante do
 * projeto diz que campanha só transiciona por webhook server-side e que nenhum
 * caminho vem do cliente; a consulta que o modal faz enquanto a pessoa espera
 * só lê.
 *
 * **A campanha não sobe aqui.** O webhook confirma que o dinheiro entrou.
 * Subir exige gravar o teto na plataforma e lê-lo de volta (ADR-0009 §2), e
 * isso é da fase de escrita de Ads. O que fica é a cobrança `paga` e o pedido
 * `pago` — e é esse estado que o agente lê para não cobrar de novo.
 *
 * Mesma forma do webhook do WhatsApp: um manipulador de `Request` para
 * `Response`, sem framework, para poder ser montado num Worker, num Node ou
 * num teste sem reescrever nada.
 */

export type ConfiguracaoDoWebhook = {
  /** O token que o Asaas manda em `asaas-access-token`, configurado no painel deles. */
  token: string;
  envio: ConfiguracaoDeEnvio;
};

export type DependenciasDoPagamento = {
  configuracao: ConfiguracaoDoWebhook;
  /**
   * Registra o evento e diz se ele é novo.
   *
   * Separado do resto pela mesma razão que no webhook do WhatsApp: é o ponto
   * de idempotência, e idempotência espalhada é a que some. A implementação
   * real é `registrarEvento`, que insere com `on conflict do nothing` e
   * `returning` — uma ida ao banco, sem janela entre ler e escrever.
   */
  registrarEvento: (evento: EventoDePagamento) => Promise<boolean>;
  /**
   * Marca a cobrança paga. Devolve a cobrança **só quando esta chamada foi a
   * que pagou** — `undefined` quando já estava paga.
   *
   * É a segunda camada de idempotência, e ela é de propósito: dinheiro é o
   * lugar de ter duas. Se o registro de evento falhar por qualquer motivo, é
   * este `undefined` que impede o aviso sair na conversa pela segunda vez.
   */
  marcarPaga: (idNoProvedor: string, pagoEm: Date) => Promise<CobrancaLida | undefined>;
  marcarProcessado: (idDoEvento: string) => Promise<void>;
  /** O telefone de quem recebe o aviso daquela conta. */
  telefoneDaConta: (accountId: string) => Promise<string | undefined>;
  /**
   * O pagamento de um PIX da conversa caiu: sobe a campanha da proposta (B11).
   *
   * Ausente — sem a Meta ou sem a cobrança ligadas —, o aviso de sempre sai e
   * a campanha não sobe. Presente, ele mesmo avisa a pessoa, nomeando o
   * negócio, e cuida da devolução se a campanha não subir.
   */
  aoConfirmarProposta?: ((cobranca: CobrancaLida) => Promise<void>) | undefined;
  /**
   * Para onde vai a subida da campanha, que não cabe na resposta HTTP.
   *
   * Subir na Meta são várias chamadas, e o Asaas reentrega o que demora. Em
   * produção a função só dispara; o dinheiro já está marcado como pago antes
   * dela, e a reentrega acha a cobrança paga e não faz nada. Ausente, como nos
   * testes, o webhook espera a subida terminar.
   */
  agendar?: ((trabalho: Promise<void>) => void) | undefined;
  agora?: () => Date;
};

export function criarWebhookDePagamento(deps: DependenciasDoPagamento) {
  const agora = deps.agora ?? (() => new Date());

  return async function manipular(requisicao: Request): Promise<Response> {
    if (requisicao.method !== 'POST') {
      return new Response('método não suportado', { status: 405 });
    }

    if (
      !tokenConfere({
        cabecalho: requisicao.headers.get('asaas-access-token'),
        esperado: deps.configuracao.token,
      })
    ) {
      return new Response('token recusado', { status: 401 });
    }

    const corpo: unknown = await requisicao.json().catch(() => undefined);
    const evento = eventoDe(corpo);

    /*
      Payload que não serve responde 200, não 500.

      O Asaas reentrega o que não recebeu 200, e um 500 nosso sobre um corpo
      que nunca vai melhorar produz uma fila que não drena. Registrar e seguir
      é o comportamento que deixa o canal saudável.
    */
    if (evento === undefined) {
      console.warn('[pagamento] evento ilegível, descartado');
      return new Response('ok', { status: 200 });
    }

    const novo = await deps.registrarEvento(evento);
    if (!novo) return new Response('ok', { status: 200 });

    if (evento.estado === 'paga') {
      const cobranca = await deps.marcarPaga(evento.idNoProvedor, agora());

      // `undefined` significa que outra entrega já pagou esta cobrança. Sem o
      // aviso, e sem erro: o estado final é o certo, e é só isso que importa.
      if (cobranca !== undefined) {
        if (cobranca.propostaId !== null && deps.aoConfirmarProposta !== undefined) {
          const subida = deps.aoConfirmarProposta(cobranca).catch((erro: unknown) => {
            console.error(
              `[pagamento] pago, mas a campanha da cobrança ${cobranca.id} não subiu`,
              erro,
            );
          });
          if (deps.agendar === undefined) await subida;
          else deps.agendar(subida);
        } else {
          await avisar(deps, cobranca);
        }
      }
    }

    await deps.marcarProcessado(evento.idDoEvento);
    return new Response('ok', { status: 200 });
  };
}

/**
 * Avisa na conversa que o pagamento caiu.
 *
 * **Nomeia o negócio**, porque o invariante manda nomeá-lo em toda ação com
 * dinheiro e um usuário pode ter vários. "Confirmado!" sem dizer de qual
 * negócio é exatamente onde a pessoa confirma a campanha da conta errada.
 *
 * **É a garantia, não o conforto.** O botão "falar com o agente" no modal é o
 * caminho rápido; esta mensagem é o que faz quem fechou a aba durante o PIX
 * não ficar sem saber que pagou.
 */
async function avisar(deps: DependenciasDoPagamento, cobranca: CobrancaLida): Promise<void> {
  const telefone = await deps.telefoneDaConta(cobranca.accountId);
  if (telefone === undefined) {
    console.warn(`[pagamento] conta ${cobranca.accountId} sem telefone para avisar`);
    return;
  }

  const valor = (cobranca.valor / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });

  const oQue =
    cobranca.plano === null ? 'a campanha que você pediu' : `a campanha "${cobranca.plano}"`;

  try {
    await enviarTexto(deps.configuracao.envio, {
      para: telefone,
      texto:
        `Pagamento confirmado: ${valor} de taxa de gestão, para ${cobranca.negocio}. ` +
        `Já estou preparando ${oQue} — te aviso aqui quando ela estiver no ar.`,
    });
  } catch (erro) {
    /*
      Falha de aviso não desfaz pagamento.

      Deixar o erro subir faria o Asaas reentregar, e a reentrega encontraria a
      cobrança já paga — então o dinheiro continuaria certo e o aviso continuaria
      sem sair, com um 500 a cada tentativa. O estado do dinheiro é o que não
      pode errar; a mensagem a pessoa alcança abrindo a conversa.
    */
    console.error('[pagamento] pago, mas o aviso não saiu', erro);
  }
}
