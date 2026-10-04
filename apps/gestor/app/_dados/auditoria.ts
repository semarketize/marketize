import 'server-only';

import { AUDITORIA } from '@marketize/fixtures';
import type { EntradaDeAuditoria } from '@marketize/core/dominio';

/**
 * O que os **operadores** fizeram — não os agentes. A trilha de auditoria é a
 * resposta a "quem da Marketize mexeu nisso", e por isso ela nunca é filtrada
 * por quem está olhando: um operador que não visse as próprias ações na
 * trilha teria onde esconder uma.
 */
export async function auditoria(): Promise<EntradaDeAuditoria[]> {
  return AUDITORIA;
}

export async function auditoriaDaConta(contaId: string): Promise<EntradaDeAuditoria[]> {
  return AUDITORIA.filter((a) => a.contaId === contaId);
}
