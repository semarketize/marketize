import 'server-only';

import { SOLICITACOES } from '@marketize/fixtures';
import type { Solicitacao } from '@marketize/core/dominio';

export async function solicitacoes(): Promise<Solicitacao[]> {
  return SOLICITACOES;
}

export async function solicitacao(id: string): Promise<Solicitacao | undefined> {
  return SOLICITACOES.find((s) => s.id === id);
}
