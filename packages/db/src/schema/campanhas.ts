import { boolean } from 'drizzle-orm/pg-core';
import { pgTable, uuid, text, jsonb, timestamptz, integer, index } from './colunas';
import { accounts } from './accounts';
import { contatos } from './contatos';

/** O acesso do cliente à Meta (migration 0007). O token só sai daqui cifrado, e só para o sistema. */
export const conexoesMeta = pgTable('conexoes_meta', {
  id: uuid('id').primaryKey().defaultRandom(),
  accountId: uuid('account_id')
    .notNull()
    .unique()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  tokenCifrado: text('token_cifrado').notNull(),
  tipoDeToken: text('tipo_de_token').notNull(),
  tokenExpiraEm: timestamptz('token_expira_em'),
  escopos: text('escopos').array().notNull().default([]),
  usuarioMetaId: text('usuario_meta_id'),
  contaDeAnuncioId: text('conta_de_anuncio_id'),
  contaDeAnuncioNome: text('conta_de_anuncio_nome'),
  moeda: text('moeda'),
  paginaId: text('pagina_id'),
  paginaNome: text('pagina_nome'),
  instagramId: text('instagram_id'),
  instagramUsuario: text('instagram_usuario'),
  local: jsonb('local'),
  opcoes: jsonb('opcoes').notNull().default({}),
  postsMostrados: jsonb('posts_mostrados').notNull().default([]),
  conectadaEm: timestamptz('conectada_em').notNull().defaultNow(),
  atualizadaEm: timestamptz('atualizada_em').notNull().defaultNow(),
});

/** O que o agente montou e espera o SIM. Uma pendente por negócio. */
export const propostasDeCampanha = pgTable('propostas_de_campanha', {
  id: uuid('id').primaryKey().defaultRandom(),
  accountId: uuid('account_id')
    .notNull()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  contatoId: uuid('contato_id')
    .notNull()
    .references(() => contatos.id, { onDelete: 'cascade' }),
  especificacao: jsonb('especificacao').notNull(),
  resumo: text('resumo').notNull(),
  estado: text('estado').notNull().default('pendente'),
  expiraEm: timestamptz('expira_em').notNull(),
  criadaEm: timestamptz('criada_em').notNull().defaultNow(),
  respondidaEm: timestamptz('respondida_em'),
});

/** O que subiu na Meta. A proposta é a chave contra duplicar. */
export const campanhas = pgTable(
  'campanhas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    propostaId: uuid('proposta_id')
      .notNull()
      .unique()
      .references(() => propostasDeCampanha.id),
    estado: text('estado').notNull().default('subindo'),
    progresso: jsonb('progresso').notNull().default({}),
    contaDeAnuncioId: text('conta_de_anuncio_id').notNull(),
    verbaTotalCentavos: integer('verba_total_centavos').notNull(),
    inicio: timestamptz('inicio').notNull(),
    termino: timestamptz('termino').notNull(),
    erro: text('erro'),
    criadaEm: timestamptz('criada_em').notNull().defaultNow(),
    atualizadaEm: timestamptz('atualizada_em').notNull().defaultNow(),
  },
  (tabela) => [index('campanhas_account_id').on(tabela.accountId)],
);

/** Isenção e interruptor — fora de `accounts`, onde o cliente tem `update`. */
export const controlesDaConta = pgTable('controles_da_conta', {
  accountId: uuid('account_id')
    .primaryKey()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  isentaDeTaxa: boolean('isenta_de_taxa').notNull().default(false),
  escritaPausada: boolean('escrita_pausada').notNull().default(false),
  atualizadoEm: timestamptz('atualizado_em').notNull().defaultNow(),
});
