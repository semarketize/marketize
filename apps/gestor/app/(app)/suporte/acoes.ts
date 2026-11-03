'use server';

import { revalidatePath } from 'next/cache';
import { avaliar, type Acao } from '@marketize/core/autonomia';
import { operadorDaSessao } from '../../_dados/excecoes';
import {
  assumirPeloSuporte,
  bloquearPeloSuporte,
  desbloquearPeloSuporte,
  devolverPeloSuporte,
  liberarPeloSuporte,
  mandarPeloSuporte,
  novidade,
  type AtendimentoPeloSuporte,
  type BloqueioPeloSuporte,
  type DesbloqueioPeloSuporte,
  type EnvioPeloSuporte,
  type LiberacaoPeloSuporte,
} from '../../_dados/conversas';

/**
 * As ações da aba Suporte.
 *
 * Todas passam pelo motor antes do banco, e todas exigem motivo escrito — é a
 * regra do ADR-0010 para origem `operador`. Mandar mensagem usa o próprio
 * texto como motivo, como na conversa da conta: a mensagem mandada **é** o
 * registro do que o operador fez.
 *
 * **O contato vem da URL, e o resto vem do banco.** Conta, telefone e se o
 * número está bloqueado são relidos aqui a cada ação — nada disso viaja no
 * pedido, porque o que viaja no pedido é o que um corpo forjado escolhe.
 *
 * Nenhuma é segurada pelo interruptor: conversar, bloquear e liberar não
 * gastam dinheiro, e a plataforma pausada é justamente quando mais se precisa
 * de alguém conversando.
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

function revalidar(contatoId: string) {
  revalidatePath('/suporte');
  revalidatePath(`/suporte/${contatoId}`);
  // A Supervisão mostra a suspeita e o atendimento aberto: as duas mudam aqui.
  revalidatePath('/');
}

export async function mandarNoSuporte({
  contatoId,
  texto,
}: {
  contatoId: string;
  texto: string;
}): Promise<EnvioPeloSuporte | Recusa> {
  const recusa = await conferir('mandar_mensagem', texto);
  if (recusa !== undefined) return recusa;
  const resultado = await mandarPeloSuporte({ contatoId, texto: texto.trim() });
  if (resultado.tipo === 'enviado') revalidar(contatoId);
  return resultado;
}

export async function assumirNoSuporte({
  contatoId,
  motivo,
}: {
  contatoId: string;
  motivo: string;
}): Promise<AtendimentoPeloSuporte | Recusa> {
  const recusa = await conferir('assumir_conversa', motivo);
  if (recusa !== undefined) return recusa;
  const resultado = await assumirPeloSuporte({ contatoId, motivo: motivo.trim() });
  if (resultado.tipo === 'assumido') revalidar(contatoId);
  return resultado;
}

export async function devolverNoSuporte({
  contatoId,
}: {
  contatoId: string;
}): Promise<AtendimentoPeloSuporte | Recusa> {
  // Devolver não pede motivo: o motivo era de assumir, e está guardado.
  const recusa = await conferir('assumir_conversa', 'devolvendo ao agente');
  if (recusa !== undefined) return recusa;
  const resultado = await devolverPeloSuporte({ contatoId });
  if (resultado.tipo === 'devolvido') revalidar(contatoId);
  return resultado;
}

export async function bloquearNoSuporte({
  contatoId,
  motivo,
}: {
  contatoId: string;
  motivo: string;
}): Promise<BloqueioPeloSuporte | Recusa> {
  const recusa = await conferir('bloquear_numero', motivo);
  if (recusa !== undefined) return recusa;
  const resultado = await bloquearPeloSuporte({ contatoId, motivo: motivo.trim() });
  if (resultado.tipo === 'bloqueado') revalidar(contatoId);
  return resultado;
}

export async function desbloquearNoSuporte({
  contatoId,
  motivo,
}: {
  contatoId: string;
  motivo: string;
}): Promise<DesbloqueioPeloSuporte | Recusa> {
  const recusa = await conferir('desbloquear_numero', motivo);
  if (recusa !== undefined) return recusa;
  const resultado = await desbloquearPeloSuporte({ contatoId, motivo: motivo.trim() });
  if (resultado.tipo === 'desbloqueado') revalidar(contatoId);
  return resultado;
}

export async function liberarNoSuporte({
  contatoId,
  motivo,
}: {
  contatoId: string;
  motivo: string;
}): Promise<LiberacaoPeloSuporte | Recusa> {
  // "É gente" fecha a suspeita na fila: é resolver uma exceção.
  const recusa = await conferir('resolver_excecao', motivo);
  if (recusa !== undefined) return recusa;
  const resultado = await liberarPeloSuporte({ contatoId, motivo: motivo.trim() });
  if (resultado.tipo === 'liberado') revalidar(contatoId);
  return resultado;
}

/** O carimbo de novidade, para a tela se atualizar sozinha. Não audita: não nomeia ninguém. */
export async function novidadeNoSuporte(): Promise<string> {
  return novidade();
}
