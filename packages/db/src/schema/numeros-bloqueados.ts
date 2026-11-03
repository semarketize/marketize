import { pgTable, uuid, text, timestamptz, integer } from './colunas';
import { users } from './users';

/**
 * Números que o agente ignora sem responder (migration 0014).
 *
 * Pelo número, e não pelo contato: o bloqueio é de quem pode escrever. A Meta
 * só aceita bloquear quem escreveu nas últimas 24 horas, então a lista vive
 * aqui e o worker pede o bloqueio lá no instante em que o número escreve.
 */
export const numerosBloqueados = pgTable('numeros_bloqueados', {
  /** E.164 com `+`, a mesma grafia de `contatos.telefone`. */
  telefone: text('telefone').primaryKey(),
  motivo: text('motivo').notNull(),
  /** Nulo quando entrou pela migration ou pelo sistema. */
  bloqueadoPor: uuid('bloqueado_por').references(() => users.id, { onDelete: 'set null' }),
  bloqueadoEm: timestamptz('bloqueado_em').notNull().defaultNow(),
  /** Quando a Meta aceitou. Daí em diante o número não consegue mais nos escrever. */
  naMetaEm: timestamptz('na_meta_em'),
  /** A última recusa da Meta, com o código. */
  metaRecusou: text('meta_recusou'),
  /** Mensagens que chegaram e foram ignoradas. */
  tentativas: integer('tentativas').notNull().default(0),
  ultimaTentativaEm: timestamptz('ultima_tentativa_em'),
});

export type NumeroBloqueado = typeof numerosBloqueados.$inferSelect;
