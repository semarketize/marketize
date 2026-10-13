import { unique } from 'drizzle-orm/pg-core';
import { pgTable, uuid, text, timestamptz, dinheiro, date, index } from './colunas';
import { accounts } from './accounts';

/** O cliente de cada conta no gateway (migration 0008). Só o sistema escreve. */
export const clientesNoProvedor = pgTable('clientes_no_provedor', {
  accountId: uuid('account_id')
    .primaryKey()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  provedor: text('provedor').notNull().default('asaas'),
  idNoProvedor: text('id_no_provedor').notNull().unique(),
  criadoEm: timestamptz('criado_em').notNull().defaultNow(),
});

/** Verba sem taxa por ciclo de origem, válida 90 dias (ADR-0009 §4, migration 0008). */
export const creditosDeVerba = pgTable(
  'creditos_de_verba',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    competenciaOrigem: date('competencia_origem', { mode: 'string' }).notNull(),
    valor: dinheiro('valor').notNull(),
    consumido: dinheiro('consumido').notNull().default('0'),
    validoAte: timestamptz('valido_ate').notNull(),
    atualizadoEm: timestamptz('atualizado_em').notNull().defaultNow(),
  },
  (tabela) => [
    index('creditos_de_verba_account_id').on(tabela.accountId),
    unique('um_credito_por_ciclo').on(tabela.accountId, tabela.competenciaOrigem),
  ],
);
