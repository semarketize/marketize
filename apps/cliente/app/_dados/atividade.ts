import 'server-only';

import { ATIVIDADE } from '@marketize/fixtures';
import type { EntradaDeAtividade } from '@marketize/core/dominio';

/** O que os agentes fizeram nesta conta, em ordem. */
export async function atividade(): Promise<EntradaDeAtividade[]> {
  return ATIVIDADE;
}
