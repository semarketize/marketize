import type { Banco } from '@marketize/db';
import {
  cobrancasParaLembrar,
  expirarVencidas,
  marcarEventoProcessado,
  marcarLembrada,
  marcarPaga,
  registrarEvento,
  telefoneDaConta,
} from '@marketize/db';
import { criarGraph } from '@marketize/ads';
import { modeloDoAmbiente } from '@marketize/agents';
import { tokenConfere } from '@marketize/pagamento';
import { criarWebhookDePagamento } from './asaas';
import type { ConfiguracaoDaMeta } from './campanha';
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
        });

  const telefone = (accountId: string) => telefoneDaConta(banco, accountId);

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
        });

  return async function atender(requisicao: Request): Promise<Response> {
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
          telefoneDaConta: telefone,
        },
        new Date(),
      );
      return Response.json(resultado);
    }

    return new Response('não encontrado', { status: 404 });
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

/** Sem corpo explicativo: quem bate numa porta desligada não precisa saber qual variável falta. */
const indisponivel = () => new Response('indisponível', { status: 503 });
