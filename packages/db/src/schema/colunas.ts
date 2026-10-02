/**
 * Reexporta os construtores de coluna com os defaults da casa, para que a
 * convenção do SPEC.md §5.1 não dependa de cada autor lembrar dela.
 *
 * `timestamptz` em vez de `timestamp`: horário sem fuso em produto que
 * registra dinheiro e auditoria é bug esperando data de virada.
 */
import { timestamp } from 'drizzle-orm/pg-core';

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
