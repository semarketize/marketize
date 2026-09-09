import { idDoAtor, papelDoAtor, referenciaDoAlvo } from '@marketize/core/audit';
import type { Auditoria, EventoDeAuditoria } from '@marketize/core/audit';
import type { BancoComContexto } from '../contexto.js';
import { auditLog } from '../schema/index.js';

/**
 * Implementação do port de auditoria sobre a transação corrente.
 *
 * Recebe a transação, não a conexão: o registro precisa ser atômico com o
 * acesso que ele audita. Auditoria em transação separada é auditoria que
 * some quando o acesso dá errado no meio — e é justamente aí que ela
 * importaria.
 */
export function auditoriaEm(tx: BancoComContexto): Auditoria {
  return {
    async registrar(evento: EventoDeAuditoria): Promise<void> {
      await tx.insert(auditLog).values({
        accountId: evento.accountId ?? null,
        actorId: idDoAtor(evento.ator),
        actorPapel: papelDoAtor(evento.ator),
        action: evento.acao,
        target: referenciaDoAlvo(evento.alvo),
        metadata: evento.metadata ?? {},
      });
    },
  };
}
