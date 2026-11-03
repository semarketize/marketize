import { boolean } from 'drizzle-orm/pg-core';
import { pgTable, uuid, text, jsonb, timestamptz, integer, index } from './colunas';
import { accounts } from './accounts';
import { contatos } from './contatos';
import { users } from './users';

/**
 * Os tipos de exceção, fechados (migration 0010).
 *
 * Fechado pelo mesmo argumento do vocabulário de `Acao` na auditoria: string
 * livre aceita `'campanha-falhou'` e `'campanha_falhou'` como coisas
 * diferentes, e a fila vira um monte de categorias que ninguém agrega. O
 * `check` do banco recusa o que não está aqui, então um tipo novo é um diff
 * de migration — que é onde se enxerga o que a operação passou a registrar.
 */
export const TIPOS_DE_EXCECAO = [
  'pediu_pessoa',
  'conta_suspensa',
  'agente_sem_modelo',
  'agente_afirmou_execucao',
  'mensagem_nao_chegou',
  'suspeito_de_robo',
  'escrita_pausada',
  'cobranca_desligada',
  'taxa_negociada',
  'cadastro_incompleto',
  'campanha_falhou',
  'teto_nao_confere',
  'taxa_a_devolver',
  'plano_falhou',
  'token_vencendo',
  'token_vencido',
  'pedido_de_ajuda',
  'conexao_travada',
  'anotacao',
] as const;

export type TipoDeExcecao = (typeof TIPOS_DE_EXCECAO)[number];
export type SeveridadeDaExcecao = 'alta' | 'media' | 'baixa';
export type EstadoDaExcecao = 'aberta' | 'resolvida' | 'dispensada';

/** A caixa de entrada da operação. `account_id` é nulo para quem ainda não é cliente. */
export const excecoes = pgTable(
  'excecoes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
    contatoId: uuid('contato_id').references(() => contatos.id, { onDelete: 'cascade' }),
    /** A identidade para não duplicar. Uma aberta por chave, garantido por índice. */
    chave: text('chave').notNull(),
    tipo: text('tipo', { enum: TIPOS_DE_EXCECAO }).notNull(),
    severidade: text('severidade', { enum: ['alta', 'media', 'baixa'] })
      .notNull()
      .default('media'),
    resumo: text('resumo').notNull(),
    detalhe: jsonb('detalhe').notNull().default({}),
    estado: text('estado', { enum: ['aberta', 'resolvida', 'dispensada'] })
      .notNull()
      .default('aberta'),
    vezes: integer('vezes').notNull().default(1),
    abertaEm: timestamptz('aberta_em').notNull().defaultNow(),
    repetidaEm: timestamptz('repetida_em'),
    resolvidaEm: timestamptz('resolvida_em'),
    resolvidaPor: uuid('resolvida_por').references(() => users.id),
    devolutiva: text('devolutiva'),
  },
  (tabela) => [
    index('excecoes_account_id').on(tabela.accountId),
    index('excecoes_contato_id').on(tabela.contatoId),
  ],
);

/**
 * O interruptor geral. Uma linha só, e a PK é o que garante isso: `boolean`
 * com `check (id)` não tem segundo valor possível.
 */
export const controlesGlobais = pgTable('controles_globais', {
  id: boolean('id').primaryKey().default(true),
  escritaPausada: boolean('escrita_pausada').notNull().default(false),
  motivo: text('motivo'),
  atualizadoEm: timestamptz('atualizado_em').notNull().defaultNow(),
  atualizadoPor: uuid('atualizado_por').references(() => users.id),
});

/** Quem assumiu a conversa, e até quando o agente fica calado. */
export const atendimentoHumano = pgTable(
  'atendimento_humano',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    contatoId: uuid('contato_id')
      .notNull()
      .references(() => contatos.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
    operadorId: uuid('operador_id')
      .notNull()
      .references(() => users.id),
    motivo: text('motivo').notNull(),
    assumidoEm: timestamptz('assumido_em').notNull().defaultNow(),
    devolveEm: timestamptz('devolve_em').notNull(),
    devolvidoEm: timestamptz('devolvido_em'),
    devolvidoPor: text('devolvido_por', { enum: ['operador', 'prazo'] }),
  },
  (tabela) => [index('atendimento_account_id').on(tabela.accountId)],
);
