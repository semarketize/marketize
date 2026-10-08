import { pgTable, uuid, text, timestamptz, integer } from './colunas';
import { papelUsuario } from './users';

/**
 * A senha de quem opera o painel.
 *
 * Tabela própria e não coluna em `users`: um hash de senha é o mesmo tipo de
 * objeto que o `resumo` de `links_magicos` — quem o lê entra como outra
 * pessoa. Como coluna, a política `users_operador_le_todos` entregaria o hash
 * do admin a qualquer operador (migration 0004).
 *
 * Cliente nunca tem linha aqui, e isso é regra do motor: `papel` vem repetido
 * para a chave estrangeira composta contra `users (id, papel)`, com um `check`
 * recusando `cliente`.
 */
export const credenciaisDeOperador = pgTable('credenciais_de_operador', {
  userId: uuid('user_id').primaryKey(),
  papel: papelUsuario('papel').notNull(),
  /** `pbkdf2$iteracoes$salt$hash`. Nunca a senha, nunca reversível. */
  senhaHash: text('senha_hash').notNull(),
  /** Nulo é "nunca trocou desde o provisionamento". A tela lê isto para exigir a troca. */
  trocadaEm: timestamptz('trocada_em'),
  /** Erradas desde o último acerto. No banco, porque em Workers a memória é por instância. */
  tentativas: integer('tentativas').notNull().default(0),
  bloqueadaAte: timestamptz('bloqueada_ate'),
  criadaEm: timestamptz('criada_em').notNull().defaultNow(),
  atualizadaEm: timestamptz('atualizada_em').notNull().defaultNow(),
});

export type CredencialDeOperador = typeof credenciaisDeOperador.$inferSelect;
export type NovaCredencialDeOperador = typeof credenciaisDeOperador.$inferInsert;
