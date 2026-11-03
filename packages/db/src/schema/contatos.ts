import { pgTable, uuid, text, timestamptz, index } from './colunas';
import { users } from './users';

/**
 * Um número que falou com o agente.
 *
 * A separação do ADR-0014: quem ainda não se cadastrou **não é um usuário**.
 * Sem ela, `users` existiria pela metade enquanto o cadastro não chegasse, e
 * toda consulta precisaria lembrar de filtrar os incompletos.
 *
 * `userId` nulo é o estado normal, não a exceção — a maioria de quem conversa
 * nunca se cadastra, e é essa a lista que a régua de reativação precisa
 * alcançar.
 */
export const contatos = pgTable(
  'contatos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** E.164 com `+`. A Meta entrega `wa_id` sem ele; normalizamos na borda. */
    telefone: text('telefone').notNull().unique(),
    /** O que o WhatsApp entrega de graça. Não é o nome do cadastro. */
    nomeDoPerfil: text('nome_do_perfil'),
    /** Preenchido no cadastro. Um usuário tem um telefone só. */
    userId: uuid('user_id')
      .unique()
      .references(() => users.id, { onDelete: 'set null' }),
    primeiroContatoEm: timestamptz('primeiro_contato_em').notNull().defaultNow(),
    ultimoContatoEm: timestamptz('ultimo_contato_em').notNull().defaultNow(),
    /** Até quando o agente fica calado por suspeita de robô (migration 0014). Vence sozinho. */
    silenciadoAte: timestamptz('silenciado_ate'),
  },
  (tabela) => [index('contatos_ultimo_contato_em').on(tabela.ultimoContatoEm)],
);

export type Contato = typeof contatos.$inferSelect;
export type NovoContato = typeof contatos.$inferInsert;
