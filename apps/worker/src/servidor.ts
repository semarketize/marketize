import type { Banco } from '@marketize/db';
import {
  cobrancasParaLembrar,
  criarLink,
  devolverPagamentoForaDoPrazo,
  expirarVencidas,
  lerCobrancaPorProvedor,
  marcarEventoProcessado,
  marcarLembrada,
  marcarPaga,
  propostaPorId,
  registrarEvento,
  telefoneDaConta,
  telefoneDoContato,
} from '@marketize/db';
import { criarGraph } from '@marketize/ads';
import { modeloDoAmbiente } from '@marketize/agents';
import { provedorDoAmbiente, tokenConfere } from '@marketize/pagamento';
import { criarWebhookDePagamento } from './asaas';
import * as excecao from './excecoes';
import {
  montarContexto,
  subirDepoisDoPagamento,
  type ConfiguracaoDaMeta,
  type PagamentoNaConversa,
} from './campanha';
import { lerConfiguracao, type ConfiguracaoInvalida } from './configuracao';
import { rodarLembretes } from './lembretes';
import { registrarMensagemEm } from './registro-de-mensagens';
import { criarWebhook, type Configuracao } from './webhook';

/**
 * As portas do worker, como uma função de `Request` para `Response`.
 *
 * **O endereço é público, e precisa ser.** A Meta e o Asaas só entregam
 * mensagem e pagamento num endereço que eles alcançam pela internet. Esconder
 * a URL não protege nada — quem protege é cada porta conferir quem bate:
 *
 *   /whatsapp          assinatura HMAC da Meta sobre o corpo bruto
 *   /asaas             token do painel do Asaas, em tempo constante
 *   /tarefas/lembretes token próprio, só para o agendador da Hostinger
 *   /saude             não faz nada além de dizer que o processo está vivo
 *
 * Nenhuma porta devolve dado de cliente. Elas recebem e agem; o que sai é
 * "ok", e a mensagem para a pessoa vai pelo WhatsApp, não na resposta.
 *
 * **Porta sem configuração responde 503, e o resto continua de pé.** O
 * `lerConfiguracao` falha cedo de propósito, para variável ausente não virar
 * assinatura recusada em silêncio. Aqui essa falha continua alta — ela vai
 * para o log na subida, com o nome do que falta —, mas derrubar o processo
 * inteiro tiraria do ar o pagamento por causa do WhatsApp, e vice-versa.
 */
export function criarAtendimento(banco: Banco, env: NodeJS.ProcessEnv = process.env) {
  let whatsapp: Configuracao | undefined;
  try {
    whatsapp = lerConfiguracao(env);
  } catch (erro) {
    console.error(`[worker] /whatsapp desligado: ${(erro as ConfiguracaoInvalida).message}`);
  }

  const tokenDoAsaas = env['ASAAS_TOKEN_WEBHOOK'];
  if (tokenDoAsaas === undefined || tokenDoAsaas === '') {
    console.error('[worker] /asaas desligado: ASAAS_TOKEN_WEBHOOK não está definida.');
  }

  const tokenDeTarefas = env['TAREFAS_TOKEN'];
  if (tokenDeTarefas === undefined || tokenDeTarefas === '') {
    console.error('[worker] /tarefas desligado: TAREFAS_TOKEN não está definida.');
  }

  const meta = configuracaoDaMeta(env);
  const cobranca = cobrancaNaConversa(env);

  const conversa =
    whatsapp === undefined
      ? undefined
      : criarWebhook({
          banco,
          configuracao: whatsapp,
          registrarMensagem: registrarMensagemEm(banco),
          // Sem chave, o modelo é `undefined` e a conversa segue com as frases
          // fixas — o aviso sai no log, na subida, nomeando a variável.
          modelo: modeloDoAmbiente(env),
          // A Meta recebe 200 antes de o modelo ser chamado. A fila por número
          // já registra a falha de cada atendimento; aqui só se solta a promessa.
          agendar: (trabalho) => {
            void trabalho;
          },
          meta,
          pagamento: cobranca,
        });

  const telefone = (accountId: string) => telefoneDaConta(banco, accountId);

  /*
    O PIX da conversa caiu: a campanha da proposta sobe. Sem a Meta ou sem a
    cobrança ligadas, fica o aviso de sempre — o dinheiro entrou, e a equipe
    sobe à mão.
  */
  const aoConfirmarProposta =
    whatsapp === undefined || meta === undefined || cobranca === undefined
      ? undefined
      : async (paga: Parameters<typeof subirDepoisDoPagamento>[2]) => {
          if (paga.propostaId === null) return;
          const proposta = await propostaPorId(banco, paga.propostaId);
          if (proposta === undefined) return;
          const para =
            (await telefoneDoContato(banco, proposta.contatoId)) ??
            (await telefoneDaConta(banco, paga.accountId));
          if (para === undefined) return;
          const ctx = montarContexto({
            banco,
            meta,
            envio: whatsapp.envio,
            telefone: para,
            accountId: paga.accountId,
            nomeDoNegocio: paga.negocio,
            contatoId: proposta.contatoId,
            linkDoPortal: async (destino) => {
              const { codigo } = await criarLink(banco, {
                contatoId: proposta.contatoId,
                finalidade: 'entrar',
              });
              return `${whatsapp.urlDoPortal}/entrar/${codigo}?para=${destino}`;
            },
            pagamento: cobranca,
          });
          await subirDepoisDoPagamento(ctx, cobranca, paga, { avisar: true });
        };

  const pagamento =
    whatsapp === undefined || tokenDoAsaas === undefined || tokenDoAsaas === ''
      ? undefined
      : criarWebhookDePagamento({
          configuracao: { token: tokenDoAsaas, envio: whatsapp.envio },
          registrarEvento: (evento) =>
            registrarEvento(banco, { idDoEvento: evento.idDoEvento, payload: evento }),
          marcarPaga: (idNoProvedor, pagoEm) => marcarPaga(banco, { idNoProvedor, pagoEm }),
          marcarProcessado: (idDoEvento) => marcarEventoProcessado(banco, idDoEvento),
          telefoneDaConta: telefone,
          lerCobranca: (idNoProvedor) => lerCobrancaPorProvedor(banco, idNoProvedor),
          devolverForaDoPrazo: (idNoProvedor) => devolverPagamentoForaDoPrazo(banco, idNoProvedor),
          ...(cobranca === undefined
            ? {}
            : { reembolsarNoProvedor: (id: string) => cobranca.provedor.reembolsar(id) }),
          aoFalharDevolucao: (devolvida, porque) =>
            excecao.taxaADevolver(banco, {
              accountId: devolvida.accountId,
              negocio: devolvida.negocio,
              cobrancaId: devolvida.id,
              valorEmCentavos: devolvida.valor,
              porque,
            }),
          aoConfirmarProposta,
          agendar: (trabalho) => {
            void trabalho;
          },
        });

  async function responder(requisicao: Request): Promise<Response> {
    const { pathname } = new URL(requisicao.url);

    if (pathname === '/saude') return new Response('ok', { status: 200 });

    if (pathname === '/whatsapp') {
      return conversa === undefined ? indisponivel() : conversa(requisicao);
    }

    if (pathname === '/asaas') {
      return pagamento === undefined ? indisponivel() : pagamento(requisicao);
    }

    if (pathname === '/tarefas/lembretes') {
      if (whatsapp === undefined || tokenDeTarefas === undefined || tokenDeTarefas === '') {
        return indisponivel();
      }
      if (requisicao.method !== 'POST')
        return new Response('método não suportado', { status: 405 });

      const cabecalho = requisicao.headers.get('authorization') ?? '';
      const informado = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : '';
      if (!tokenConfere({ cabecalho: informado, esperado: tokenDeTarefas })) {
        return new Response('token recusado', { status: 401 });
      }

      const resultado = await rodarLembretes(
        {
          envio: whatsapp.envio,
          cobrancasParaLembrar: (corte) => cobrancasParaLembrar(banco, { lembrarApos: corte }),
          marcarLembrada: (id) => marcarLembrada(banco, id),
          expirarVencidas: (agora) => expirarVencidas(banco, agora),
          // **Mata o QR junto com a cobrança.** O prazo de trinta minutos é
          // nosso; sem esta chamada o código do Asaas segue pagável por mais
          // de um ano, e o pagamento que entrar depois cai no caminho de
          // devolução em vez de virar campanha.
          cancelarNoProvedor:
            cobranca === undefined ? undefined : (id: string) => cobranca.provedor.cancelar(id),
          telefoneDaConta: telefone,
        },
        new Date(),
      );
      return Response.json(resultado);
    }

    return new Response('não encontrado', { status: 404 });
  }

  return async function atender(requisicao: Request): Promise<Response> {
    return comCabecalhosFixos(await responder(requisicao));
  };
}

/**
 * A Meta, se a chave dos tokens estiver no ambiente.
 *
 * Sem ela, o worker não consegue abrir o token de ninguém — então o agente
 * não propõe campanha e o SIM não sobe nada. O aviso sai na subida, nomeando
 * a variável, como as outras portas.
 */
function configuracaoDaMeta(env: NodeJS.ProcessEnv): ConfiguracaoDaMeta | undefined {
  const chave = env['CHAVE_DOS_TOKENS_META']?.trim();
  if (chave === undefined || chave === '') {
    console.error('[worker] campanha desligada: CHAVE_DOS_TOKENS_META não está definida.');
    return undefined;
  }
  const escritaLigada = env['ESCRITA_EM_ADS'] !== 'desligada';
  if (!escritaLigada) console.warn('[worker] ESCRITA_EM_ADS=desligada: nenhuma campanha sobe.');
  return {
    graph: criarGraph({ versao: env['META_VERSAO'] ?? 'v23.0' }),
    chaveDosTokens: chave,
    escritaLigada,
  };
}

/**
 * A cobrança da taxa na conversa, se o Asaas estiver no ambiente.
 *
 * **Sem `ASAAS_CHAVE`, desligada — e não em andaime.** No portal o andaime
 * serve para revisar a tela; na conversa ele mandaria a um cliente de verdade
 * um PIX que não é PIX. Sem a chave, só a conta isenta sobe campanha.
 */
function cobrancaNaConversa(env: NodeJS.ProcessEnv): PagamentoNaConversa | undefined {
  const { provedor, andaime } = provedorDoAmbiente(env);
  if (andaime !== undefined) {
    console.error(
      '[worker] cobrança da taxa desligada: ASAAS_CHAVE não está definida — só a conta isenta sobe campanha.',
    );
    return undefined;
  }
  return { provedor };
}

/**
 * Os dois cabeçalhos que fazem sentido aqui, em toda resposta.
 *
 * O worker não devolve HTML nem página que o navegador renderize, então
 * `X-Frame-Options` e `Referrer-Policy` não têm o que proteger — eles entram
 * pelos `next.config.ts` do cliente e do gestor, onde há página. Sobram os
 * dois que valem para resposta de texto: `nosniff`, para o navegador não
 * adivinhar o tipo do corpo, e HSTS, porque a Meta e o Asaas entregam aqui
 * por HTTPS e não há motivo para aceitar menos.
 *
 * Preserva o que a porta já definiu: o `Content-Type` do `Response.json` e o
 * que o webhook do WhatsApp devolve continuam intactos.
 */
function comCabecalhosFixos(resposta: Response): Response {
  const cabecalhos = new Headers(resposta.headers);
  cabecalhos.set('Strict-Transport-Security', 'max-age=31536000');
  cabecalhos.set('X-Content-Type-Options', 'nosniff');
  return new Response(resposta.body, {
    status: resposta.status,
    statusText: resposta.statusText,
    headers: cabecalhos,
  });
}

/** Sem corpo explicativo: quem bate numa porta desligada não precisa saber qual variável falta. */
const indisponivel = () => new Response('indisponível', { status: 503 });
