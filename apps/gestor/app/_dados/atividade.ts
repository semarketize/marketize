import 'server-only';

import { ATIVIDADE } from '@marketize/fixtures';
import type { EntradaDeAtividade } from '@marketize/core/dominio';

/** O que os agentes fizeram, em todas as contas. */
export async function atividade(): Promise<EntradaDeAtividade[]> {
  return ATIVIDADE;
}

export async function atividadeDaConta(contaId: string): Promise<EntradaDeAtividade[]> {
  return ATIVIDADE.filter((a) => a.contaId === contaId);
}
