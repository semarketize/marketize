import { pgTable, text, timestamptz } from './colunas';

/**
 * Mensagens já processadas.
 *
 * A Cloud API reentrega quando não recebe 200 a tempo, e o invariante do
 * projeto diz que todo webhook é idempotente. A chave é o id da mensagem, que
 * a Meta garante único — guardá-lo é o que impede a reentrega virar ação
 * dobrada.
 */
export const whatsappMensagens = pgTable('whatsapp_mensagens', {
  mensagemId: text('mensagem_id').primaryKey(),
  recebidaEm: timestamptz('recebida_em').notNull().defaultNow(),
});

export type MensagemRecebida = typeof whatsappMensagens.$inferSelect;
export type NovaMensagemRecebida = typeof whatsappMensagens.$inferInsert;
