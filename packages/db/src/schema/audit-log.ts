import { pgTable, uuid, text, jsonb, timestamptz } from './colunas.js';
import { accounts } from './accounts.js';
import { papelUsuario } from './users.js';

/**
 * Append-only: sem grant e sem política de update ou delete (ver migration
 * 0001). O tipo não expressa isso — o banco expressa.
 */
export const auditLog = pgTable('audit_log', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Nulo quando o evento não pertence a uma conta, como o login de um operador. */
  accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'set null' }),
  actorId: uuid('actor_id'),
  actorPapel: papelUsuario('actor_papel'),
  action: text('action').notNull(),
  target: text('target').notNull(),
  metadata: jsonb('metadata').notNull().default({}),
  ocorridoEm: timestamptz('ocorrido_em').notNull().defaultNow(),
});

export type RegistroDeAuditoria = typeof auditLog.$inferSelect;
export type NovoRegistroDeAuditoria = typeof auditLog.$inferInsert;
