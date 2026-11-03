import { pgTable, uuid, text, jsonb, timestamptz, integer, index } from './colunas';
import { accounts } from './accounts';
import { contatos } from './contatos';
import { users } from './users';

/**
 * As três tabelas do agente — migration 0005 e `docs/AI-SPEC-agente.md` §4.
 *
 * Juntas num arquivo porque nascem juntas e se leem juntas: a conversa produz
 * o briefing, e o briefing produz o plano.
 */

/** O consumo de uma chamada ao modelo, nas linhas que ele gerou. */
const consumo = {
  modelo: text('modelo'),
  tokensEntrada: integer('tokens_entrada'),
  tokensCacheLidos: integer('tokens_cache_lidos'),
  tokensCacheEscritos: integer('tokens_cache_escritos'),
  tokensSaida: integer('tokens_saida'),
};

/**
 * O histórico da conversa, por contato.
 *
 * Por contato e não por conta: a conversa começa antes do cadastro (RF-59), e
 * é ela que deixa o agente lembrar, depois, o que a pessoa já contou.
 */
export const conversaMensagens = pgTable(
  'conversa_mensagens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    contatoId: uuid('contato_id')
      .notNull()
      .references(() => contatos.id, { onDelete: 'cascade' }),
    papel: text('papel', { enum: ['pessoa', 'agente'] }).notNull(),
    texto: text('texto').notNull(),
    /**
     * O id que a Meta devolveu no envio — a chave para casar o aviso de
     * entrega com esta linha. Nulo no que a pessoa mandou: não é nosso.
     */
    mensagemId: text('mensagem_id'),
    /** O último aviso da Meta sobre esta mensagem. Nulo = nunca soubemos. */
    entrega: text('entrega', { enum: ['enviada', 'entregue', 'lida', 'falhou'] }),
    entregaErroCodigo: integer('entrega_erro_codigo'),
    entregaErro: text('entrega_erro'),
    entregaEm: timestamptz('entrega_em'),
    /** Quem da equipe mandou pelo painel (migration 0015). Nulo na fala do agente. */
    operadorId: uuid('operador_id').references(() => users.id, { onDelete: 'set null' }),
    ...consumo,
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
  },
  (tabela) => [index('conversa_mensagens_contato_criado').on(tabela.contatoId, tabela.criadoEm)],
);

/** O briefing, uma linha por versão (RF-08). Versão gravada não muda. */
export const contextosDoNegocio = pgTable(
  'contextos_do_negocio',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    versao: integer('versao').notNull(),
    /** A forma é `Briefing`, de `@marketize/core/briefing`. */
    dados: jsonb('dados').notNull(),
    origem: text('origem', { enum: ['conversa', 'portal'] }).notNull(),
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
  },
  (tabela) => [index('contextos_do_negocio_account_id').on(tabela.accountId)],
);

export type EstadoDoPlanoNoBanco = 'escrevendo' | 'pronto' | 'aprovado' | 'rejeitado' | 'falhou';

/** O plano do Estrategista (RF-20), com a versão do briefing que o gerou. */
export const planosEstrategicos = pgTable(
  'planos_estrategicos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    contextoId: uuid('contexto_id')
      .notNull()
      .references(() => contextosDoNegocio.id, { onDelete: 'cascade' }),
    estado: text('estado', {
      enum: ['escrevendo', 'pronto', 'aprovado', 'rejeitado', 'falhou'],
    })
      .notNull()
      .default('escrevendo'),
    resumo: text('resumo'),
    /** `{ titulo, corpo }[]` — a forma que `/plano/estrategico` desenha. */
    secoes: jsonb('secoes'),
    ...consumo,
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
    prontoEm: timestamptz('pronto_em'),
    decididoEm: timestamptz('decidido_em'),
  },
  (tabela) => [index('planos_estrategicos_account_id').on(tabela.accountId)],
);
