import 'server-only';

import { criarBanco, criarConexao, type Banco } from '@marketize/db';

/**
 * A conexão do app, criada uma vez.
 *
 * Em desenvolvimento o Next recarrega o módulo a cada mudança, e uma conexão
 * nova por recarga esgota o pool do Postgres em minutos — que é a causa nº 1
 * de saturação registrada no ADR-0001. O cache no `globalThis` é a forma
 * padrão de sobreviver ao recarregamento sem virar vazamento em produção,
 * onde o módulo é avaliado uma vez só.
 */
const chave = Symbol.for('marketize.banco');

type ComCache = typeof globalThis & { [chave]?: Banco };

export function banco(): Banco {
  const global = globalThis as ComCache;
  global[chave] ??= criarBanco(criarConexao());
  return global[chave];
}
