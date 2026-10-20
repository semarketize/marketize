import { pgTable, uuid, text, integer, timestamptz, index, primaryKey } from './colunas';
import { boolean } from 'drizzle-orm/pg-core';
import { users } from './users';

/**
 * Quem deixou contato numa página de captação — migration 0012.
 *
 * Nem `users` nem `contatos`, e o porquê está escrito na migration: um
 * `users` existir já significa cadastro completo, e `contatos` quer dizer
 * "este número falou com o agente". Quem preencheu um formulário na feira não
 * é nenhum dos dois ainda.
 *
 * O telefone é a chave natural e está em E.164 por `check` — é o que permite
 * cruzar com `contatos` e saber quem do evento virou conversa e quem virou
 * cliente, sem nenhuma coluna de estado para envelhecer.
 */
export const leads = pgTable(
  'leads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** E.164 com `+`, igual a `contatos.telefone`. É a junção do funil. */
    telefone: text('telefone').notNull().unique(),
    nome: text('nome').notNull(),
    negocio: text('negocio').notNull(),
    /** Handle nu, sem `@` e sem URL — o formato que a API da Meta pede (ADR-0012). */
    instagram: text('instagram'),
    segmento: text('segmento').notNull(),
    /** A campanha: `finc`. Sai do subdomínio que recebeu o pedido. */
    origem: text('origem').notNull(),
    /** Marcado pelo freio da página quando o ritmo passa do esperado. */
    suspeito: boolean('suspeito').notNull().default(false),
    consentimentoVersao: text('consentimento_versao').notNull(),
    consentimentoEm: timestamptz('consentimento_em').notNull(),
    /** A nota do operador — o único campo desta tabela que ele escreve. */
    observacao: text('observacao'),
    enviadoVezes: integer('enviado_vezes').notNull().default(1),
    criadoEm: timestamptz('criado_em').notNull().defaultNow(),
    atualizadoEm: timestamptz('atualizado_em').notNull().defaultNow(),
  },
  (tabela) => [
    index('leads_origem').on(tabela.origem),
    index('leads_criado_em').on(tabela.criadoEm),
  ],
);

/**
 * As listas que o operador cria para organizar.
 *
 * Tabela e não `text[]` na linha do lead: renomear é uma linha, e um nome
 * digitado errado não vira um valor paralelo que vive para sempre.
 */
export const etiquetas = pgTable('etiquetas', {
  id: uuid('id').primaryKey().defaultRandom(),
  nome: text('nome').notNull().unique(),
  /** Do conjunto fechado do `Selo` (ADR-0005), nunca hex livre. */
  cor: text('cor').notNull().default('neutro'),
  criadoEm: timestamptz('criado_em').notNull().defaultNow(),
  /** Nulo quer dizer "foi o sistema" — o caso da etiqueta da origem. */
  criadoPor: uuid('criado_por').references(() => users.id, { onDelete: 'set null' }),
});

export const leadsEtiquetas = pgTable(
  'leads_etiquetas',
  {
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id, { onDelete: 'cascade' }),
    etiquetaId: uuid('etiqueta_id')
      .notNull()
      .references(() => etiquetas.id, { onDelete: 'cascade' }),
    aplicadaEm: timestamptz('aplicada_em').notNull().defaultNow(),
    aplicadaPor: uuid('aplicada_por').references(() => users.id, { onDelete: 'set null' }),
  },
  (tabela) => [
    primaryKey({ columns: [tabela.leadId, tabela.etiquetaId] }),
    index('leads_etiquetas_por_etiqueta').on(tabela.etiquetaId),
  ],
);

export type Lead = typeof leads.$inferSelect;
export type Etiqueta = typeof etiquetas.$inferSelect;
