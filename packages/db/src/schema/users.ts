import { pgEnum, pgTable, uuid, text, timestamptz } from './colunas';

export const papelUsuario = pgEnum('papel_usuario', ['cliente', 'operador', 'admin']);

/**
 * Gente cadastrada — e sempre completa.
 *
 * Quem só conversou com o agente está em `contatos`. Essa separação é o que
 * permite `nome` e `email` serem obrigatórios aqui: um `users` existir **é**
 * o cadastro estar completo, e não há estado intermediário para consultar
 * errado (ADR-0014).
 *
 * `accountId` saiu na migration 0002: um usuário pode ter vários negócios, e
 * coluna única não representa isso. O vínculo mora em `usuarios_contas`.
 */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  papel: papelUsuario('papel').notNull(),
  nome: text('nome').notNull(),
  email: text('email').notNull(),
  /**
   * CPF ou CNPJ, sem formatação. Obrigatório para cliente — é o que o Asaas
   * pede para criar cliente lá. Operador e admin não são cobrados.
   */
  cpfCnpj: text('cpf_cnpj'),
  bloqueadoEm: timestamptz('bloqueado_em'),
  criadoEm: timestamptz('criado_em').notNull().defaultNow(),
  atualizadoEm: timestamptz('atualizado_em').notNull().defaultNow(),
});

export type Usuario = typeof users.$inferSelect;
export type NovoUsuario = typeof users.$inferInsert;
