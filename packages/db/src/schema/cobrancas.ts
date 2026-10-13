import { pgTable, uuid, text, timestamptz, dinheiro, date, integer, index } from './colunas';
import { accounts } from './accounts';
import { pedidosDeCampanha } from './pedidos-de-campanha';

/**
 * A taxa de gestão cobrada — ADR-0009, ADR-0018.
 *
 * Duas coisas aqui não são detalhe de implementação:
 *
 * **`valor` é calculado no servidor.** O invariante diz que a taxa nunca sai
 * de valor informado pelo cliente. O formulário manda a verba declarada; quem
 * aplica a faixa é `calcularCobranca` do lado de cá. Se o valor pudesse vir do
 * corpo da requisição, o modelo inteiro seria contornável no DevTools.
 *
 * **`pontosBase` e `saldoConsumido` são gravados, não recalculados na
 * leitura.** A faixa melhora retroativamente dentro do ciclo (ADR-0009 §3), e
 * recalcular depois daria resposta diferente conforme o momento da consulta —
 * a memória de cálculo que a tela mostra passaria a discordar do que foi
 * cobrado de fato.
 */
export const cobrancas = pgTable(
  'cobrancas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    pedidoId: uuid('pedido_id')
      .notNull()
      .references(() => pedidosDeCampanha.id, { onDelete: 'cascade' }),
    /**
     * O handle que o agente usa para reencontrar esta cobrança, e que na fase
     * do cartão vira o link que ele manda.
     *
     * **Não é link mágico.** Não troca por sessão e não vive em
     * `links_magicos`. São credenciais diferentes com a mesma forma: um link de
     * entrar é de uso único e queima na troca; uma referência de cobrança é
     * lida várias vezes enquanto a pessoa paga. Juntar as duas é como se perde
     * a regra de uso único de uma delas.
     */
    referenciaPublica: text('referencia_publica').notNull().unique(),
    /** O primeiro dia do mês. A faixa é pelo acumulado do ciclo (ADR-0009 §3). */
    competencia: date('competencia', { mode: 'string' }).notNull(),
    valor: dinheiro('valor').notNull(),
    /** A faixa aplicada, em pontos-base. Nulo quando negociado. */
    pontosBase: integer('pontos_base'),
    /** Quanto desta cobrança saiu do crédito de verba, que entra antes dela. */
    saldoConsumido: dinheiro('saldo_consumido').notNull().default('0'),
    /** O total de verba sem taxa que o ciclo gerou, no cálculo desta cobrança (migration 0008). */
    verbaGeradaNoCiclo: dinheiro('verba_gerada_no_ciclo').notNull().default('0'),
    /** Só `pix` no MVP. A coluna existe para o cartão entrar sem migration de dados. */
    meio: text('meio').notNull().default('pix'),
    estado: text('estado').notNull().default('aberta'),
    /** O id no Asaas. Único: duas linhas no mesmo pagamento é dobrar recebimento. */
    idNoProvedor: text('id_no_provedor').unique(),
    venceEm: timestamptz('vence_em').notNull(),
    pagoEm: timestamptz('pago_em'),
    /** Quando o lembrete do minuto 20 saiu. Nulo é "ainda não". */
    lembradaEm: timestamptz('lembrada_em'),
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
  },
  (tabela) => [
    index('cobrancas_account_id').on(tabela.accountId),
    index('cobrancas_pedido_id').on(tabela.pedidoId),
    index('cobrancas_competencia').on(tabela.accountId, tabela.competencia),
  ],
);

export type Cobranca = typeof cobrancas.$inferSelect;
export type NovaCobrancaNoBanco = typeof cobrancas.$inferInsert;
