import 'server-only';

import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import {
  entrarComCodigoDigitado,
  pedirCodigoDeEntrada,
  quemEDoContato,
  trocarLinkPorSessao,
} from '@marketize/db';
import { grafiasDoNumero, telefoneDigitado } from '@marketize/whatsapp';
import { banco } from './banco';
import { gravarSessao } from './sessao';
import { mandarCodigo } from './whatsapp';

/**
 * Entrar pelo portal, por iniciativa do cliente (RF-60, ADR-0015).
 *
 * O caminho comum é o agente mandar o link na conversa. Este aqui é para quem
 * abre o site direto: a pessoa digita o número e recebe **um código de seis
 * números** pelo modelo aprovado `codigo_de_verificacao`.
 *
 * Código, e não link, por causa da janela de 24 horas do WhatsApp: fora dela
 * só sai modelo aprovado, e o modelo de autenticação não carrega link. Quem
 * abre o site quase sempre está fora da janela — o link em texto livre que
 * esta tela mandava antes não chegava para essas pessoas.
 */

/**
 * O cerco ao pedido (ADR-0015 §3): o `id` da linha, num cookie que o
 * JavaScript da página não lê. A conferência só acontece contra ele.
 */
const COOKIE_DO_PEDIDO = 'marketize_pedido_de_entrada';
const VALIDADE_DO_PEDIDO_EM_SEGUNDOS = 15 * 60;

async function gravarCerco(pedidoId: string): Promise<void> {
  (await cookies()).set(COOKIE_DO_PEDIDO, pedidoId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: VALIDADE_DO_PEDIDO_EM_SEGUNDOS,
  });
}

/**
 * Pede o código de entrada.
 *
 * **O efeito visível é sempre o mesmo**, exista a conta ou não: o cookie de
 * cerco é gravado nos três casos — conta, sem conta, número inválido —, com a
 * mesma forma. Se só quem tem conta recebesse o cookie, o primeiro
 * `document.cookie`, ou a ausência dele, entregaria quem é cliente.
 *
 * O número digitado aqui **não cria contato**: senão qualquer pessoa encheria
 * a nossa base com números alheios, e cada um deles receberia mensagem nossa.
 */
export async function pedirCodigoParaEntrar(digitado: string): Promise<void> {
  let telefone: string | undefined;
  try {
    telefone = telefoneDigitado(digitado);
  } catch {
    telefone = undefined;
  }

  const pedido =
    telefone === undefined
      ? { pedidoId: randomUUID() }
      : await pedirCodigoDeEntrada(banco(), grafiasDoNumero(telefone));
  await gravarCerco(pedido.pedidoId);

  if (pedido.codigo === undefined || pedido.para === undefined) return;

  // **Depois da resposta**, e sem poder estourar. Esperar o envio aqui faria
  // quem tem conta esperar centenas de milissegundos a mais que quem não tem —
  // e o cronômetro viraria o conferidor de clientes. Uma exceção, pior ainda:
  // 500 só para quem tem conta, que foi como o vazamento apareceu na
  // verificação. `mandarCodigo` nunca estoura, e o `after` tira o envio do
  // caminho da resposta.
  const { codigo, para } = pedido;
  after(() => mandarCodigo(para, codigo));
}

export type EntradaPeloCodigo =
  | { ok: true }
  /** Errado, vencido, esgotado, fantasma: uma resposta só (ADR-0015 §3). */
  | { ok: false; motivo: 'nao_confere' }
  /** O navegador não devolveu o cookie de cerco — bloqueio de cookie ou outro aparelho. */
  | { ok: false; motivo: 'sem_pedido' };

/** Confere o código contra o pedido do cookie e, se conferir, abre a sessão. */
export async function entrarComCodigoDoPedido(codigoDigitado: string): Promise<EntradaPeloCodigo> {
  const jarra = await cookies();
  const pedidoId = jarra.get(COOKIE_DO_PEDIDO)?.value;
  if (pedidoId === undefined) return { ok: false, motivo: 'sem_pedido' };

  const codigo = codigoDigitado.replace(/\D/g, '');
  const conferido = await entrarComCodigoDigitado(banco(), { pedidoId, codigo });
  if (!conferido.ok) return { ok: false, motivo: 'nao_confere' };

  const quem = await quemEDoContato(banco(), conferido.contatoId);
  if (quem === undefined) return { ok: false, motivo: 'nao_confere' };

  await gravarSessao({ userId: quem.userId, accountId: quem.accountId, papel: 'cliente' });
  jarra.delete(COOKIE_DO_PEDIDO);
  return { ok: true };
}

export type EntradaConferida =
  | { ok: true }
  | {
      ok: false;
      motivo: 'inexistente' | 'expirado' | 'ja_usado' | 'finalidade_errada' | 'sem_cadastro';
    };

/**
 * Troca o código de entrada por uma sessão, e **queima o código**.
 *
 * A queima é atômica em `trocarLinkPorSessao`: duas requisições com o mesmo
 * código disputam a mesma linha e só uma passa. É o caso real de quem toca no
 * link, a tela demora, e ela toca de novo.
 *
 * Recusa quem ainda não se cadastrou. O link de entrada só é mandado para
 * quem já tem conta, mas um código vazado de outra finalidade não pode virar
 * sessão sem usuário — `comContexto()` receberia um `account_id` que não
 * existe, e a RLS devolveria vazio sem dizer por quê.
 */
export async function entrarComCodigo(codigo: string): Promise<EntradaConferida> {
  const trocado = await trocarLinkPorSessao(banco(), { codigo, finalidadeEsperada: 'entrar' });
  if (!trocado.ok) return { ok: false, motivo: trocado.motivo };

  const quem = await quemEDoContato(banco(), trocado.contatoId);
  if (quem === undefined) return { ok: false, motivo: 'sem_cadastro' };

  await gravarSessao({ userId: quem.userId, accountId: quem.accountId, papel: 'cliente' });
  return { ok: true };
}
