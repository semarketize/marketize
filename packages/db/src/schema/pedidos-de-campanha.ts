import { pgTable, uuid, text, jsonb, timestamptz, dinheiro, index } from './colunas';
import { accounts } from './accounts';
import { propostasDeCampanha } from './campanhas';

/**
 * O que o cliente pediu e pagou, antes de existir campanha — ADR-0018.
 *
 * **Por que é tabela, e não um campo numa campanha.** A sequência do ADR-0009
 * §2 é declara → paga → grava o teto na Meta → lê de volta → só então a
 * campanha sobe. Entre o primeiro passo e o último existe algo que o cliente
 * pediu e pagou e que ainda não é campanha. Sem lugar para isso, o dinheiro
 * entra e a intenção se perde na conversa.
 *
 * É também o que permite o agente cumprir o pedido do Marco: ele lê o pedido,
 * vê a cobrança paga do lado, e sobe a campanha sem cobrar de novo.
 */
export const pedidosDeCampanha = pgTable(
  'pedidos_de_campanha',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    /** A campanha do plano de mídia, ou nulo quando a pessoa pediu outra coisa. */
    plano: text('plano'),
    /**
     * A verba declarada. É a base da taxa (ADR-0009 §1), e é ela que vira teto
     * gravado na plataforma e lido de volta antes de a campanha subir.
     */
    verbaDeclarada: dinheiro('verba_declarada').notNull(),
    /**
     * O que o wizard compôs: o que anunciar, observações.
     *
     * `jsonb` e não colunas: a forma deste conteúdo é do agente, não do banco.
     * Colunas aqui seriam o formulário que o ADR-0013 tirou, agora com schema.
     */
    briefing: jsonb('briefing').notNull().default({}),
    estado: text('estado').notNull().default('aguardando_pagamento'),
    /**
     * A proposta que o SIM aceitou (migration 0008). Nulo no pedido feito pelo
     * portal. Um pedido **vivo** por proposta (migration 0009): o cancelado,
     * do PIX que venceu, não segura a vaga.
     */
    propostaId: uuid('proposta_id').references(() => propostasDeCampanha.id),
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
    atualizadoEm: timestamptz('atualizado_em').notNull().defaultNow(),
  },
  (tabela) => [
    index('pedidos_de_campanha_account_id').on(tabela.accountId),
    index('pedidos_de_campanha_estado').on(tabela.estado),
  ],
);

export type EstadoDoPedido =
  'aguardando_pagamento' | 'pago' | 'no_ar' | 'cancelado' | 'reembolsado';

export type PedidoDeCampanha = typeof pedidosDeCampanha.$inferSelect;
export type NovoPedidoDeCampanha = typeof pedidosDeCampanha.$inferInsert;
