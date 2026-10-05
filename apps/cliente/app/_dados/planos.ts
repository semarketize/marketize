import 'server-only';

import { PLANO_DE_MIDIA, PLANO_ESTRATEGICO } from '@marketize/fixtures';
import type { PlanoDeMidia } from '@marketize/core/dominio';

/** O que o Estrategista escreveu. Chega da Fase 3. */
export async function planoEstrategico(): Promise<typeof PLANO_ESTRATEGICO> {
  return PLANO_ESTRATEGICO;
}

/** O que o Gestor de Mídia escreveu a partir do plano aprovado. Fase 4. */
export async function planoDeMidia(): Promise<PlanoDeMidia> {
  return PLANO_DE_MIDIA;
}
