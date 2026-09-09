import { sql } from 'drizzle-orm';
import type { Banco } from './client.js';

/**
 * O contexto de uma requisição, do ponto de vista do banco.
 *
 * Union discriminada, não um objeto com campos opcionais: um operador não
 * tem accountId, e o tipo é quem impede que alguém "esqueça" de preencher e
 * caia numa política mais larga do que deveria.
 */
export type ContextoDeRequisicao =
  | { papel: 'cliente'; accountId: string; userId: string }
  | { papel: 'operador' | 'admin'; userId: string }
  /** Trabalho server-side sem usuário: cadastro, webhook, ingestão. */
  | { papel: 'sistema'; motivo: string };

/** Mapa fechado. Nome de papel nunca vem de string livre — `set role` não parametriza. */
const PAPEL_NO_BANCO = {
  cliente: 'marketize_cliente',
  operador: 'marketize_operador',
  admin: 'marketize_operador',
  sistema: 'marketize_sistema',
} as const satisfies Record<ContextoDeRequisicao['papel'], string>;

function claimsDe(contexto: ContextoDeRequisicao): Record<string, string> {
  switch (contexto.papel) {
    case 'cliente':
      return { papel: 'cliente', account_id: contexto.accountId, user_id: contexto.userId };
    case 'operador':
    case 'admin':
      return { papel: contexto.papel, user_id: contexto.userId };
    case 'sistema':
      return { papel: 'sistema' };
  }
}

/** A transação que o Drizzle entrega ao callback — já com papel e claims aplicados. */
export type BancoComContexto = Parameters<Parameters<Banco['transaction']>[0]>[0];

/**
 * Executa `trabalho` numa transação com papel e claims aplicados via
 * `set local` — descartados no fim da transação, sem vazar para a próxima
 * requisição que pegar a mesma conexão do pool.
 *
 * Este é o único caminho de leitura e escrita de dado de cliente. O papel de
 * conexão da aplicação é `noinherit` e não tem grant nenhum por conta
 * própria, então uma query fora daqui falha com "permission denied" em vez
 * de enxergar todas as contas.
 */
export async function comContexto<T>(
  banco: Banco,
  contexto: ContextoDeRequisicao,
  trabalho: (db: BancoComContexto) => Promise<T>,
): Promise<T> {
  const papel = PAPEL_NO_BANCO[contexto.papel];
  const claims = JSON.stringify(claimsDe(contexto));

  return banco.transaction(async (tx) => {
    // `set role` não aceita parâmetro; por isso o nome vem de PAPEL_NO_BANCO,
    // um mapa fechado, e nunca de string construída em runtime.
    await tx.execute(sql.raw(`set local role ${papel}`));
    await tx.execute(sql`select set_config('request.jwt.claims', ${claims}, true)`);
    return trabalho(tx);
  });
}
