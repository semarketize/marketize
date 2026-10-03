/**
 * O port de autenticação — T0.11.
 *
 * O ADR-0001 pede este port para que trocar de fornecedor seja escrever um
 * adapter, e não reescrever o produto. Com entrada por link mágico
 * (ADR-0014), o fornecedor hoje somos nós: o link é nosso, a tabela é nossa, e
 * a sessão é um selo que assinamos. O port continua valendo — ele é o que
 * mantém o resto do código sem saber disso.
 *
 * **A sessão existe para virar claims.** As políticas de RLS leem
 * `current_account_id()` do JWT da transação, e é `comContexto()` em
 * `packages/db` quem as aplica. O que este pacote produz é exatamente o que
 * aquele consome — nada mais.
 */

export type PapelDeSessao = 'cliente' | 'operador' | 'admin';

/** Quem está agindo, e em qual negócio. */
export type Sessao = {
  userId: string;
  /** A conta em que a pessoa está agindo agora. Um usuário pode ter várias. */
  accountId: string;
  papel: PapelDeSessao;
};

export type SessaoLida = {
  sessao: Sessao;
  emitidaEm: Date;
  expiraEm: Date;
  /**
   * Se passou de metade da validade.
   *
   * É o gatilho da renovação deslizante: reemitir a cada requisição escreveria
   * um cookie por página carregada, e nunca reemitir faria a pessoa ser
   * deslogada no meio do uso. Metade é o ponto em que renovar custa pouco e
   * resolve.
   */
  valeRenovar: boolean;
};

export interface PortDeAutenticacao {
  /** Produz o selo que vai no cookie. */
  selar: (sessao: Sessao) => string;
  /** Lê o selo. `undefined` para qualquer coisa inválida — sem distinguir por quê. */
  abrir: (selo: string) => SessaoLida | undefined;
}
