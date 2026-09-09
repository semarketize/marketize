import { pgEnum, pgTable, uuid, text, timestamptz } from './colunas.js';
import { accounts } from './accounts.js';

export const papelUsuario = pgEnum('papel_usuario', ['cliente', 'operador', 'admin']);

export const users = pgTable('users', {
  /** Mesmo id do usuário no provedor de auth — pareados pelo port @marketize/auth. */
  id: uuid('id').primaryKey(),
  /** Nulo para operador e admin. A restrição `usuario_cliente_tem_conta` no banco impõe o par. */
  accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
  papel: papelUsuario('papel').notNull(),
  email: text('email').notNull(),
  nome: text('nome'),
  bloqueadoEm: timestamptz('bloqueado_em'),
  criadoEm: timestamptz('criado_em').notNull().defaultNow(),
  atualizadoEm: timestamptz('atualizado_em').notNull().defaultNow(),
});

export type Usuario = typeof users.$inferSelect;
export type NovoUsuario = typeof users.$inferInsert;
