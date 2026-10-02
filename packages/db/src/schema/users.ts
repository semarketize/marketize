import { pgEnum, pgTable, uuid, text, timestamptz, uniqueIndex } from './colunas';

export const papelUsuario = pgEnum('papel_usuario', ['cliente', 'operador', 'admin']);

/**
 * `account_id` saiu na migration 0002: um usuário pode ter vários negócios
 * (ADR-0014 §5), e coluna única não representa isso. O vínculo mora em
 * `usuarios_contas`.
 */
export const users = pgTable(
  'users',
  {
    /** Mesmo id do usuário no provedor de auth — pareados pelo port @marketize/auth. */
    id: uuid('id').primaryKey(),
    papel: papelUsuario('papel').notNull(),
    /**
     * A identidade no WhatsApp, em E.164 (`+5531999998888`). Verificada pela
     * Meta — o webhook só entrega número registrado. Nula para operador e
     * admin, que entram por e-mail e senha (RF-02).
     */
    telefone: text('telefone'),
    /** Nulo até o cadastro (RF-58). Operador e admin são obrigados a ter. */
    email: text('email'),
    nome: text('nome'),
    /** CPF ou CNPJ, sem formatação. O Asaas exige um dos dois para criar cliente. */
    cpfCnpj: text('cpf_cnpj'),
    /** Nulo = conversa livre, sem poder agir na conta (RF-58, RF-59). */
    cadastroCompletoEm: timestamptz('cadastro_completo_em'),
    bloqueadoEm: timestamptz('bloqueado_em'),
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
    atualizadoEm: timestamptz('atualizado_em').notNull().defaultNow(),
  },
  (tabela) => [uniqueIndex('users_telefone_unico').on(tabela.telefone)],
);

export type Usuario = typeof users.$inferSelect;
export type NovoUsuario = typeof users.$inferInsert;
