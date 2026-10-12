import { pgTable, uuid, text, timestamptz, index, integer } from './colunas';

/**
 * O código de seis números do cadastro pelo site (migration 0006).
 *
 * Presa ao telefone, e não a um contato: quem se cadastra pelo site ainda não
 * é contato, e só vira quando o código confere e o cadastro termina. Guarda o
 * resumo, nunca o código.
 */
export const verificacoesDeTelefone = pgTable(
  'verificacoes_de_telefone',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    telefone: text('telefone').notNull(),
    resumoDoCodigo: text('resumo_do_codigo').notNull(),
    tentativas: integer('tentativas').notNull().default(0),
    expiraEm: timestamptz('expira_em').notNull(),
    conferidaEm: timestamptz('conferida_em'),
    usadaEm: timestamptz('usada_em'),
    criadaEm: timestamptz('criada_em').notNull().defaultNow(),
  },
  (tabela) => [
    index('verificacoes_de_telefone_telefone_criada').on(tabela.telefone, tabela.criadaEm),
    index('verificacoes_de_telefone_expira_em').on(tabela.expiraEm),
  ],
);
