import 'server-only';

import { PLANO_DE_MIDIA, PLANO_ESTRATEGICO } from '@marketize/fixtures';

/** O que o Estrategista escreveu. Chega da Fase 3. */
export async function planoEstrategico(): Promise<typeof PLANO_ESTRATEGICO> {
  return PLANO_ESTRATEGICO;
}

/** O que o Gestor de Mídia escreveu a partir do plano aprovado. Fase 4. */
export async function planoDeMidia(): Promise<typeof PLANO_DE_MIDIA> {
  return PLANO_DE_MIDIA;
}
