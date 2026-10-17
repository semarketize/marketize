'use server';

import { revalidatePath } from 'next/cache';
import { avaliar, type Acao } from '@marketize/core/autonomia';
import { operadorDaSessao } from '../../_dados/excecoes';
import {
  convidar,
  definirBloqueio,
  type BloqueioNaTela,
  type ConviteNaTela,
} from '../../_dados/operadores';

/**
 * As ações sobre quem entra no painel.
 *
 * Passam pelo motor antes do banco, como as de dinheiro: a exigência de
 * `admin` existe em **duas** camadas — aqui, por `avaliar`, e dentro de
 * `@marketize/db`, por `exigirAdmin`. Uma guarda que só existe num lugar é uma
 * guarda que o próximo chamador esquece.
 */

async function conferir(acao: Acao, motivo: string): Promise<{ porque: string } | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { porque: 'Sua sessão expirou. Entre de novo.' };

  const decisao = avaliar({
    acao,
    origem: 'operador',
    papel: operador.papel,
    motivo,
    // O interruptor geral não segura nenhuma das duas: plataforma parada é
    // exatamente quando alguém precisa entrar para ajudar.
    controles: { escritaPausadaNaConta: false, escritaPausadaNaPlataforma: false },
  });
  return decisao.pode ? undefined : { porque: decisao.explicacao };
}

export async function convidarPessoa(pedido: {
  nome: string;
  email: string;
  papel: 'operador' | 'admin';
  motivo: string;
}): Promise<ConviteNaTela> {
  const recusa = await conferir('dar_acesso_ao_painel', pedido.motivo);
  if (recusa !== undefined) return { tipo: 'recusada', porque: recusa.porque };

  const resultado = await convidar(pedido);
  if (resultado.tipo === 'convidado') revalidatePath('/usuarios');
  return resultado;
}

export async function alternarAcesso(pedido: {
  userId: string;
  bloquear: boolean;
  motivo: string;
}): Promise<BloqueioNaTela> {
  const recusa = await conferir(
    pedido.bloquear ? 'tirar_acesso_ao_painel' : 'dar_acesso_ao_painel',
    pedido.motivo,
  );
  if (recusa !== undefined) return { tipo: 'recusada', porque: recusa.porque };

  const resultado = await definirBloqueio({
    userId: pedido.userId,
    bloqueado: pedido.bloquear,
    motivo: pedido.motivo,
  });
  if (resultado.tipo === 'feito') revalidatePath('/usuarios');
  return resultado;
}
