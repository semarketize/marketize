import { pgTable, uuid, text, timestamptz } from './colunas.js';

export const accounts = pgTable('accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  nome: text('nome').notNull(),
  bloqueadaEm: timestamptz('bloqueada_em'),
  criadaEm: timestamptz('criada_em').notNull().defaultNow(),
  atualizadaEm: timestamptz('atualizada_em').notNull().defaultNow(),
});

export type Account = typeof accounts.$inferSelect;
export type NovaAccount = typeof accounts.$inferInsert;
