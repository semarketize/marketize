import { pgTable, text, jsonb, timestamptz, primaryKey } from './colunas';

/**
 * Eventos de pagamento já vistos.
 *
 * Mesma forma de `whatsappMensagens`, e pela mesma razão: o provedor reentrega
 * quando não recebe 200 a tempo, e o invariante do projeto diz que todo webhook
 * é idempotente.
 *
 * **A garantia mora na chave primária**, não num `if` em memória. Em Workers
 * cada instância tem a sua memória, e lá o `if` deixa de contar sem ninguém
 * perceber — é o mesmo defeito que o ADR-0015 Risco 4 já registra para o
 * limite de pedidos de link.
 *
 * `provedor` na chave porque um dia haverá mais de um, e id de evento do Asaas
 * não tem razão nenhuma para não colidir com id de outro provedor.
 */
export const webhookEventos = pgTable(
  'webhook_eventos',
  {
    provedor: text('provedor').notNull(),
    idDoEvento: text('id_do_evento').notNull(),
    recebidoEm: timestamptz('recebido_em').notNull().defaultNow(),
    /** Nulo enquanto o processamento não terminou. É o que distingue recebido de feito. */
    processadoEm: timestamptz('processado_em'),
    payload: jsonb('payload'),
  },
  (tabela) => [primaryKey({ columns: [tabela.provedor, tabela.idDoEvento] })],
);

export type EventoDeWebhook = typeof webhookEventos.$inferSelect;
export type NovoEventoDeWebhook = typeof webhookEventos.$inferInsert;
