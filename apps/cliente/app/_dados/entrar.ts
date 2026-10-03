import 'server-only';

import { contatoDoTelefone, criarLink, trocarLinkPorSessao } from '@marketize/db';
import { quemEDoContato } from '@marketize/db';
import { enviarTexto, paraE164 } from '@marketize/whatsapp';
import { banco } from './banco';
import { gravarSessao } from './sessao';

/**
 * Entrar pelo portal, por iniciativa do cliente (RF-60).
 *
 * O caminho comum é o agente mandar o link. Este aqui existe para quem abre o
 * site direto, e manda o link **pela conversa do WhatsApp** — não por SMS nem
 * por e-mail: é o canal que a pessoa já usa e o único em que temos certeza de
 * que o número é dela.
 */

/** 10 minutos e 3 tentativas por número. Memória do processo, por enquanto. */
const JANELA_EM_MS = 10 * 60_000;
const TENTATIVAS_NA_JANELA = 3;

const tentativas = new Map<string, number[]>();

function excedeuOLimite(telefone: string): boolean {
  const agora = Date.now();
  const recentes = (tentativas.get(telefone) ?? []).filter((t) => agora - t < JANELA_EM_MS);

  if (recentes.length >= TENTATIVAS_NA_JANELA) {
    tentativas.set(telefone, recentes);
    return true;
  }

  tentativas.set(telefone, [...recentes, agora]);
  return false;
}

/**
 * Pede o link de entrada.
 *
 * **A resposta é sempre a mesma**, exista a conta ou não. Dizer "esse número
 * não tem conta" transformaria a tela num conferidor de quem é cliente da
 * Marketize — qualquer um poderia testar uma lista de números e descobrir
 * quais são nossos.
 *
 * Pelo mesmo motivo o número digitado aqui **não cria contato**: senão
 * qualquer pessoa encheria a nossa base com números alheios, e cada um deles
 * receberia mensagem nossa.
 */
export async function pedirLinkDeEntrada(telefoneDigitado: string): Promise<void> {
  let telefone: string;
  try {
    telefone = paraE164(telefoneDigitado);
  } catch {
    return;
  }

  if (excedeuOLimite(telefone)) return;

  const contato = await contatoDoTelefone(banco(), telefone);
  if (contato === undefined || !contato.cadastrado) return;

  const { codigo } = await criarLink(banco(), {
    contatoId: contato.contatoId,
    finalidade: 'entrar',
  });

  const envio = {
    phoneNumberId: process.env['WHATSAPP_PHONE_NUMBER_ID'] ?? '',
    token: process.env['WHATSAPP_TOKEN'] ?? '',
    versao: process.env['WHATSAPP_VERSAO'] ?? 'v23.0',
  };
  const portal = (process.env['URL_DO_PORTAL'] ?? '').replace(/\/+$/, '');

  // **Nada aqui pode estourar.** Uma exceção vira 500, e 500 só acontece para
  // quem tem conta — enquanto quem não tem sai antes e recebe 200. A diferença
  // de status entrega exatamente o que esta função existe para esconder, e foi
  // assim que o vazamento apareceu na verificação: token inválido no ambiente,
  // envio estourando, e os dois caminhos deixando de ser indistinguíveis.
  try {
    // Duas mensagens, e o link vai sozinho na segunda — tocar e segurar no
    // WhatsApp copia a mensagem inteira (RF-62).
    await enviarTexto(envio, {
      para: telefone,
      texto: 'Aqui está o link para entrar. Ele vale por 15 minutos e só funciona uma vez.',
    });
    await enviarTexto(envio, { para: telefone, texto: `${portal}/entrar/${codigo}` });
  } catch (erro) {
    console.error('link de entrada não saiu', erro);
  }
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
