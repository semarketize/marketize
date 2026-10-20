'use server';

import { revalidatePath } from 'next/cache';
import { anotarObservacao, criarLista, porEtiqueta, tiraEtiqueta } from '../../../_dados/leads';

/**
 * As ações do CRM. O trabalho mora em `_dados/leads`, que é por onde o painel
 * fala com o banco — e é lá que o portão da sessão é conferido, porque server
 * action não passa pelo layout.
 */
export type Resultado = { ok: true } | { ok: false; porque: string };

const SEM_SESSAO: Resultado = {
  ok: false,
  porque: 'Sua sessão não vale mais. Entre de novo.',
};

export async function aplicarEtiqueta(leadId: string, etiquetaId: string): Promise<Resultado> {
  if (!(await porEtiqueta(leadId, etiquetaId))) return SEM_SESSAO;
  revalidatePath('/marketing/leads');
  return { ok: true };
}

export async function removerEtiqueta(leadId: string, etiquetaId: string): Promise<Resultado> {
  if (!(await tiraEtiqueta(leadId, etiquetaId))) return SEM_SESSAO;
  revalidatePath('/marketing/leads');
  return { ok: true };
}

export async function novaLista(nome: string, cor: string): Promise<Resultado> {
  const limpo = nome.trim();
  if (limpo.length < 2) {
    return { ok: false, porque: 'Dê um nome à lista — pelo menos duas letras.' };
  }
  if (!(await criarLista(limpo, cor))) return SEM_SESSAO;
  revalidatePath('/marketing/leads');
  return { ok: true };
}

export async function anotar(leadId: string, observacao: string): Promise<Resultado> {
  if (!(await anotarObservacao(leadId, observacao))) return SEM_SESSAO;
  revalidatePath('/marketing/leads');
  return { ok: true };
}
