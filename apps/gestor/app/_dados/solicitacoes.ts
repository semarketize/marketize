import 'server-only';

import { SOLICITACOES } from '@marketize/fixtures';
import type { Solicitacao } from '@marketize/core/dominio';

/** Toda a fila, de todas as contas — é a tela de trabalho do operador. */
export async function solicitacoes(): Promise<Solicitacao[]> {
  return SOLICITACOES;
}

export async function solicitacoesDaConta(contaId: string): Promise<Solicitacao[]> {
  return SOLICITACOES.filter((s) => s.contaId === contaId);
}
