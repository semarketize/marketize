import { pgTable, uuid, text, timestamptz, index, integer } from './colunas';
import { contatos } from './contatos';
import { accounts } from './accounts';

/**
 * Credencial de uso único para entrar no portal (RF-60, ADR-0014 §4).
 *
 * **Guarda o resumo, nunca o código.** Banco vazado não entrega link
 * utilizável. O tipo não expressa isso — o nome da coluna e a migration
 * expressam, e nenhum papel de cliente ou operador tem grant aqui.
 */
export const linksMagicos = pgTable(
  'links_magicos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** sha256 do código, em hex. */
    resumo: text('resumo').notNull().unique(),
    /**
     * Aponta para o contato, não para o usuário: o primeiro link que existe é
     * o de cadastro, mandado para quem ainda não é usuário. Como todo usuário
     * tem um contato, a referência serve aos dois casos.
     */
    contatoId: uuid('contato_id')
      .notNull()
      .references(() => contatos.id, { onDelete: 'cascade' }),
    /** Para qual negócio o link abre. Nulo quando o destino não depende de conta. */
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
    /** O que este link destrava. Link de conectar conta não serve de chave mestra. */
    finalidade: text('finalidade').notNull(),
    expiraEm: timestamptz('expira_em').notNull(),
    usadoEm: timestamptz('usado_em'),
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
    /**
     * sha256(id:código) dos seis números — só na finalidade `entrar` pedida
     * pelo portal (ADR-0015 §1). Mesma linha do link: usar um queima o outro.
     */
    resumoDoCodigo: text('resumo_do_codigo'),
    /** Tentativas de código. Na quinta, a linha não aceita mais nenhuma. */
    tentativas: integer('tentativas').notNull().default(0),
  },
  (tabela) => [
    index('links_magicos_contato_id').on(tabela.contatoId),
    index('links_magicos_contato_criado').on(tabela.contatoId, tabela.criadoEm),
    index('links_magicos_account_id').on(tabela.accountId),
    index('links_magicos_expira_em').on(tabela.expiraEm),
  ],
);

export type LinkMagico = typeof linksMagicos.$inferSelect;
export type NovoLinkMagico = typeof linksMagicos.$inferInsert;
