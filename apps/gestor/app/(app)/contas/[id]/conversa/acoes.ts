'use server';

import { revalidatePath } from 'next/cache';
import { avaliar, type Acao } from '@marketize/core/autonomia';
import {
  assumir,
  corrigir,
  destravar,
  devolver,
  mandarComoEquipe,
  type EnvioDaEquipe,
} from '../../../../_dados/suporte';
import { operadorDaSessao } from '../../../../_dados/excecoes';

/**
 * As ações de suporte de uma conta.
 *
 * Todas passam pelo motor antes do banco, e todas exigem motivo escrito — é a
 * regra do ADR-0010 para origem `operador`, e aqui ela vale literalmente: cada
 * uma destas mexe na conta de outra pessoa.
 *
 * **Nenhuma é segurada pelo interruptor**, e isso é deliberado: conta com a
 * escrita pausada é justamente a que mais precisa de alguém conversando com
 * ela — o cliente está lendo "a equipe já foi avisada".
 */

const SOLTO = { escritaPausadaNaConta: false, escritaPausadaNaPlataforma: false };

export type Recusa = { tipo: 'recusada'; porque: string };

async function conferir(acao: Acao, motivo: string): Promise<Recusa | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) {
    return { tipo: 'recusada', porque: 'Sua sessão expirou. Entre de novo.' };
  }
  const decisao = avaliar({
    acao,
    origem: 'operador',
    papel: operador.papel,
    motivo,
    controles: SOLTO,
  });
  return decisao.pode ? undefined : { tipo: 'recusada', porque: decisao.explicacao };
}

export type ResultadoDoEnvio = EnvioDaEquipe | Recusa;

/**
 * Manda uma mensagem como equipe.
 *
 * O texto é o próprio motivo: a mensagem que foi mandada **é** o registro do
 * que o operador fez. Pedir uma justificativa separada seria pedir que ele
 * escrevesse duas vezes a mesma coisa.
 */
export async function mandarMensagem({
  accountId,
  texto,
}: {
  accountId: string;
  texto: string;
}): Promise<ResultadoDoEnvio> {
  const recusa = await conferir('mandar_mensagem', texto);
  if (recusa !== undefined) return recusa;

  const resultado = await mandarComoEquipe({ accountId, texto });
  if (resultado.tipo === 'enviado') revalidatePath(`/contas/${accountId}/conversa`);
  return resultado;
}

export type ResultadoDoAtendimento =
  | { tipo: 'assumido' }
  | { tipo: 'devolvido' }
  /** Outro operador já está atendendo este contato. */
  | { tipo: 'ja_atendido' }
  | { tipo: 'nada_a_devolver' }
  | Recusa;

export async function assumirConversa({
  accountId,
  motivo,
}: {
  accountId: string;
  motivo: string;
}): Promise<ResultadoDoAtendimento> {
  const recusa = await conferir('assumir_conversa', motivo);
  if (recusa !== undefined) return recusa;

  const aberto = await assumir({ accountId, motivo });
  if (aberto === undefined) return { tipo: 'ja_atendido' };
  revalidatePath(`/contas/${accountId}/conversa`);
  return { tipo: 'assumido' };
}

export async function devolverConversa({
  accountId,
}: {
  accountId: string;
}): Promise<ResultadoDoAtendimento> {
  // Devolver não pede motivo: o motivo era de assumir, e está guardado. Quem
  // devolve está encerrando o que já foi explicado.
  const recusa = await conferir('assumir_conversa', 'devolvendo ao agente');
  if (recusa !== undefined) return recusa;

  const devolvido = await devolver({ accountId });
  if (!devolvido) return { tipo: 'nada_a_devolver' };
  revalidatePath(`/contas/${accountId}/conversa`);
  return { tipo: 'devolvido' };
}

export type ResultadoDoDestrave = { tipo: 'destravado'; queimados: number } | Recusa;

export async function destravarEntradaDaConta({
  accountId,
  motivo,
}: {
  accountId: string;
  motivo: string;
}): Promise<ResultadoDoDestrave> {
  const recusa = await conferir('destravar_entrada', motivo);
  if (recusa !== undefined) return recusa;

  const queimados = await destravar({ accountId, motivo });
  if (queimados === undefined) {
    return { tipo: 'recusada', porque: 'Não achei o contato desta conta.' };
  }
  revalidatePath(`/contas/${accountId}/conversa`);
  return { tipo: 'destravado', queimados };
}

export type ResultadoDaCorrecao = { tipo: 'corrigido' } | { tipo: 'nada_mudou' } | Recusa;

export async function corrigirCadastroDaConta({
  accountId,
  mudanca,
  motivo,
}: {
  accountId: string;
  mudanca: { nome?: string; email?: string; cpfCnpj?: string };
  motivo: string;
}): Promise<ResultadoDaCorrecao> {
  const recusa = await conferir('corrigir_cadastro', motivo);
  if (recusa !== undefined) return recusa;

  // **Remonta o objeto a partir das três chaves conhecidas**, em vez de
  // repassar o que chegou. O tipo do parâmetro some em tempo de execução, e
  // isto aqui vem da rede: um corpo forjado com `papel` ou `bloqueadoEm`
  // alcançaria colunas de `users` que nenhuma tela edita. `corrigirCadastro`
  // tem a mesma lista do outro lado, e as duas são de propósito — esta
  // recusa na borda, aquela recusa no banco.
  const mudou = await corrigir({
    accountId,
    mudanca: {
      ...(typeof mudanca.nome === 'string' ? { nome: mudanca.nome } : {}),
      ...(typeof mudanca.email === 'string' ? { email: mudanca.email } : {}),
      ...(typeof mudanca.cpfCnpj === 'string' ? { cpfCnpj: mudanca.cpfCnpj } : {}),
    },
    motivo,
  });
  if (!mudou) return { tipo: 'nada_mudou' };
  revalidatePath(`/contas/${accountId}/conversa`);
  return { tipo: 'corrigido' };
}
