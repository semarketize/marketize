'use server';

import { revalidatePath } from 'next/cache';
import { avaliar, type Acao } from '@marketize/core/autonomia';
import { operadorDaSessao } from '../../../_dados/excecoes';
import {
  alternarCampanha,
  anonimizar,
  cancelarPropostaDaConta,
  confirmarAMao,
  creditar,
  estornar,
  type ResultadoNaMeta,
} from '../../../_dados/intervencao';

/**
 * As ações sobre uma conta — campanha, dinheiro, exclusão.
 *
 * Todas passam pelo motor antes do banco. As de dinheiro e a de exclusão
 * exigem `admin`, e a exigência existe em **duas** camadas: aqui, pelo motor,
 * e dentro de `@marketize/db`, por `exigirAdmin`. Uma guarda que só existe num
 * lugar é uma guarda que o próximo chamador esquece.
 */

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
    // O interruptor **não** segura o operador aqui: pausar passa sempre (é o
    // que reduz risco), e o resto destas é dinheiro ou exclusão, que a regra
    // de cada ação já marca como fora do alcance do interruptor.
    controles: { escritaPausadaNaConta: false, escritaPausadaNaPlataforma: false },
  });
  return decisao.pode ? undefined : { tipo: 'recusada', porque: decisao.explicacao };
}

export type ResultadoDaCampanha = ResultadoNaMeta | Recusa;

export async function alternarCampanhaDaConta({
  accountId,
  campanhaId,
  pausar,
  motivo,
}: {
  accountId: string;
  campanhaId: string;
  pausar: boolean;
  motivo: string;
}): Promise<ResultadoDaCampanha> {
  const recusa = await conferir(pausar ? 'pausar_campanha' : 'retomar_campanha', motivo);
  if (recusa !== undefined) return recusa;

  const resultado = await alternarCampanha({ accountId, campanhaId, pausar, motivo });
  if (resultado.tipo === 'feito') revalidatePath(`/contas/${accountId}/campanhas`);
  return resultado;
}

export type ResultadoSimples = { tipo: 'feito'; detalhe?: string } | { tipo: 'nada' } | Recusa;

export async function cancelarPropostaPendente({
  accountId,
  motivo,
}: {
  accountId: string;
  motivo: string;
}): Promise<ResultadoSimples> {
  const recusa = await conferir('cancelar_proposta', motivo);
  if (recusa !== undefined) return recusa;
  const feito = await cancelarPropostaDaConta({ accountId, motivo });
  if (feito) revalidatePath(`/contas/${accountId}`);
  return feito ? { tipo: 'feito' } : { tipo: 'nada' };
}

export async function lancarCreditoNaConta({
  accountId,
  valorEmCentavos,
  motivo,
}: {
  accountId: string;
  valorEmCentavos: number;
  motivo: string;
}): Promise<ResultadoSimples> {
  const recusa = await conferir('lancar_credito', motivo);
  if (recusa !== undefined) return recusa;
  try {
    const feito = await creditar({ accountId, valorEmCentavos, motivo });
    if (feito) revalidatePath(`/contas/${accountId}`);
    return feito ? { tipo: 'feito' } : { tipo: 'nada' };
  } catch (erro) {
    return { tipo: 'recusada', porque: erro instanceof Error ? erro.message : 'não deu' };
  }
}

export async function confirmarPagamentoDaConta({
  accountId,
  cobrancaId,
  motivo,
}: {
  accountId: string;
  cobrancaId: string;
  motivo: string;
}): Promise<ResultadoSimples> {
  const recusa = await conferir('confirmar_pagamento', motivo);
  if (recusa !== undefined) return recusa;
  try {
    const feito = await confirmarAMao({ accountId, cobrancaId, motivo });
    if (feito) revalidatePath(`/contas/${accountId}`);
    return feito ? { tipo: 'feito' } : { tipo: 'nada' };
  } catch (erro) {
    return { tipo: 'recusada', porque: erro instanceof Error ? erro.message : 'não deu' };
  }
}

export async function estornarTaxaDaConta({
  accountId,
  cobrancaId,
  motivo,
}: {
  accountId: string;
  cobrancaId: string;
  motivo: string;
}): Promise<ResultadoSimples> {
  const recusa = await conferir('estornar_taxa', motivo);
  if (recusa !== undefined) return recusa;
  try {
    const feito = await estornar({ accountId, cobrancaId, motivo });
    if (feito) revalidatePath(`/contas/${accountId}`);
    return feito ? { tipo: 'feito' } : { tipo: 'nada' };
  } catch (erro) {
    return { tipo: 'recusada', porque: erro instanceof Error ? erro.message : 'não deu' };
  }
}

/**
 * Anonimiza a conta — o direito de exclusão da LGPD.
 *
 * O que sai é dado pessoal; cobrança, campanha e `audit_log` ficam, porque são
 * registro fiscal e de operação. A conta é bloqueada no mesmo movimento.
 */
export async function anonimizarAConta({
  accountId,
  motivo,
}: {
  accountId: string;
  motivo: string;
}): Promise<ResultadoSimples> {
  const recusa = await conferir('anonimizar_conta', motivo);
  if (recusa !== undefined) return recusa;
  try {
    const feito = await anonimizar({ accountId, motivo });
    if (feito === undefined) return { tipo: 'nada' };
    revalidatePath(`/contas/${accountId}`);
    return {
      tipo: 'feito',
      detalhe: `${String(feito.usuarios)} pessoa(s) e ${String(feito.falas)} mensagem(ns).`,
    };
  } catch (erro) {
    return { tipo: 'recusada', porque: erro instanceof Error ? erro.message : 'não deu' };
  }
}
