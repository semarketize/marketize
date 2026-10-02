import { pgTable, uuid, text, timestamptz, index } from './colunas';
import { accounts } from './accounts';

/**
 * Mensagens já processadas.
 *
 * A Cloud API reentrega quando não recebe 200 a tempo, e o invariante do
 * projeto diz que todo webhook é idempotente. A chave é o id da mensagem, que
 * a Meta garante único — guardá-lo é o que impede a reentrega virar ação
 * dobrada.
 */
export const whatsappMensagens = pgTable(
  'whatsapp_mensagens',
  {
    mensagemId: text('mensagem_id').primaryKey(),
    /** Nulo enquanto o número não resolve uma conta — a primeira mensagem de quem ainda não tem negócio. */
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
    recebidaEm: timestamptz('recebida_em').notNull().defaultNow(),
  },
  (tabela) => [index('whatsapp_mensagens_account_id').on(tabela.accountId)],
);

export type MensagemRecebida = typeof whatsappMensagens.$inferSelect;
export type NovaMensagemRecebida = typeof whatsappMensagens.$inferInsert;
