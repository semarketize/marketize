/**
 * Reexporta os construtores de coluna com os defaults da casa, para que a
 * convenção do SPEC.md §5.1 não dependa de cada autor lembrar dela.
 *
 * `timestamptz` em vez de `timestamp`: horário sem fuso em produto que
 * registra dinheiro e auditoria é bug esperando data de virada.
 */
import { timestamp, numeric, date, integer } from 'drizzle-orm/pg-core';

export {
  pgTable,
  pgEnum,
  uuid,
  text,
  jsonb,
  index,
  uniqueIndex,
  primaryKey,
} from 'drizzle-orm/pg-core';

export const timestamptz = (nome: string) => timestamp(nome, { withTimezone: true, mode: 'date' });

export { date, integer };

/**
 * Dinheiro, sempre `numeric(14,2)` e sempre lido como **string**.
 *
 * O invariante do projeto diz "dinheiro em `numeric(14,2)`, nunca float". O
 * `mode: 'string'` é a metade esquecida dessa regra: o padrão do Drizzle
 * entrega `numeric` como `number`, e aí o float que a coluna existe para
 * evitar entra de volta na borda da leitura. Em string, a conversão para
 * centavos inteiros acontece de propósito, num lugar só.
 */
export const dinheiro = (nome: string) =>
  numeric(nome, { precision: 14, scale: 2, mode: 'string' });
