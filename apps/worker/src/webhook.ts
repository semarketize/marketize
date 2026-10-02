import {
  assinaturaConfere,
  enviarTexto,
  mensagensDe,
  responderVerificacao,
  type ConfiguracaoDeEnvio,
  type MensagemRecebida,
} from '@marketize/whatsapp';
import {
  criarLink,
  criarUsuarioDoNumero,
  quemE,
  type Banco,
  type DonoDoNumero,
} from '@marketize/db';
import { decidirResposta, type EstadoDeQuemFala } from './conversa';

export type Configuracao = {
  appSecret: string;
  verifyToken: string;
  envio: ConfiguracaoDeEnvio;
  /** Base do portal, sem barra no fim. O link de cadastro pendura aqui. */
  urlDoPortal: string;
};

export type Dependencias = {
  banco: Banco;
  configuracao: Configuracao;
  /**
   * Marca a mensagem como processada e diz se ela é nova.
   *
   * Separado do resto porque é o ponto de idempotência, e idempotência que
   * mora espalhada é a que some. A Cloud API reentrega quando não recebe 200
   * a tempo — sem isto, uma lentidão nossa viraria duas respostas, e um dia
   * duas campanhas.
   */
  registrarMensagem: (mensagemId: string) => Promise<{ nova: boolean }>;
};

/**
 * O endpoint do WhatsApp.
 *
 * Devolve um manipulador de `Request` para `Response` — sem framework, sem
 * servidor. É o que permite montá-lo num Worker da Cloudflare, num Node, ou
 * num teste, sem reescrever nada: a decisão de onde isso roda é da Fase 3
 * (ADR-0011), e adiá-la custa uma função.
 */
export function criarWebhook(deps: Dependencias) {
  return async function manipular(requisicao: Request): Promise<Response> {
    const url = new URL(requisicao.url);

    if (requisicao.method === 'GET') {
      const desafio = responderVerificacao({
        parametros: url.searchParams,
        verifyToken: deps.configuracao.verifyToken,
      });
      return desafio === undefined
        ? new Response('verificação recusada', { status: 403 })
        : new Response(desafio, { status: 200, headers: { 'content-type': 'text/plain' } });
    }

    if (requisicao.method !== 'POST') {
      return new Response('método não suportado', { status: 405 });
    }

    // Texto bruto, e só depois `JSON.parse`. A assinatura é sobre os bytes
    // que chegaram; reserializar o objeto produz outros.
    const corpoBruto = await requisicao.text();

    if (
      !assinaturaConfere({
        corpoBruto,
        cabecalho: requisicao.headers.get('x-hub-signature-256'),
        appSecret: deps.configuracao.appSecret,
      })
    ) {
      // 403 e nada mais. Dizer *por que* a assinatura falhou ajudaria quem
      // está tentando forjá-la.
      return new Response('assinatura inválida', { status: 403 });
    }

    let payload: unknown;
    try {
      payload = JSON.parse(corpoBruto);
    } catch {
      // 200 de propósito: payload que não é JSON não melhora na reentrega.
      return new Response('ok', { status: 200 });
    }

    for (const mensagem of mensagensDe(payload)) {
      await atender(deps, mensagem);
    }

    // Sempre 200 depois da assinatura conferida. Erro nosso no meio do
    // atendimento não deve virar reentrega infinita — ele vira log.
    return new Response('ok', { status: 200 });
  };
}

async function atender(deps: Dependencias, mensagem: MensagemRecebida): Promise<void> {
  const { nova } = await deps.registrarMensagem(mensagem.id);
  if (!nova) return;

  // Camada 1 do ADR-0014 §6: a conta vem do número, nunca da conversa.
  const dono = await quemE(deps.banco, mensagem.telefone);

  if (dono === undefined) {
    const userId = await criarUsuarioDoNumero(deps.banco, {
      telefone: mensagem.telefone,
      nome: mensagem.nome,
    });

    // O usuário recém-criado vai junto: quem chega já pedindo para anunciar
    // recebe o link de cadastro na mesma resposta, e para gerar o link é
    // preciso saber de quem ele é.
    await responder(
      deps,
      mensagem,
      { tipo: 'desconhecido' },
      {
        userId,
        nome: mensagem.nome ?? null,
        cadastroCompleto: false,
        bloqueado: false,
        contas: [],
      },
    );
    return;
  }

  await responder(deps, mensagem, estadoDe(dono), dono);
}

function estadoDe(dono: DonoDoNumero): EstadoDeQuemFala {
  return {
    tipo: 'conhecido',
    nome: dono.nome,
    cadastroCompleto: dono.cadastroCompleto,
    bloqueado: dono.bloqueado,
    contas: dono.contas,
  };
}

async function responder(
  deps: Dependencias,
  mensagem: MensagemRecebida,
  estado: EstadoDeQuemFala,
  dono: DonoDoNumero | undefined,
): Promise<void> {
  const resposta = decidirResposta({ estado, mensagem });
  if (resposta.tipo === 'silencio') return;

  const enviar = (texto: string) =>
    enviarTexto(deps.configuracao.envio, { para: mensagem.telefone, texto });

  if (resposta.tipo === 'convite_de_cadastro' && dono !== undefined) {
    const { codigo } = await criarLink(deps.banco, {
      userId: dono.userId,
      finalidade: 'cadastro',
    });

    // Duas mensagens, e o link vai sozinho na segunda. É a mesma razão do
    // RF-62 para o PIX: tocar e segurar no WhatsApp copia a mensagem
    // inteira, e link no meio de uma frase é link que a pessoa não consegue
    // isolar quando quer mandar para outra pessoa ou abrir em outro aparelho.
    await enviar(resposta.texto);
    await enviar(`${deps.configuracao.urlDoPortal}/cadastro/${codigo}`);
    return;
  }

  await enviar(resposta.texto);
}
