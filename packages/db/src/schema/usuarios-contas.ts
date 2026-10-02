import { pgTable, uuid, timestamptz, index, primaryKey } from './colunas';
import { users } from './users';
import { accounts } from './accounts';

/**
 * Quais negócios cada usuário acessa.
 *
 * Substitui `users.account_id`, que não representava o dono de duas lojas
 * falando pelo mesmo número (ADR-0014 §5). É também onde mora o risco que
 * aquele ADR nomeia: existe um passo de escolha de conta, e é nele que a
 * campanha sobe na conta errada. O banco garante o alcance; quem garante a
 * escolha é o agente, nomeando o negócio antes de qualquer ação com dinheiro.
 */
export const usuariosContas = pgTable(
  'usuarios_contas',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
  },
  (tabela) => [
    primaryKey({ columns: [tabela.userId, tabela.accountId] }),
    index('usuarios_contas_account_id').on(tabela.accountId),
  ],
);

export type VinculoUsuarioConta = typeof usuariosContas.$inferSelect;
export type NovoVinculoUsuarioConta = typeof usuariosContas.$inferInsert;
