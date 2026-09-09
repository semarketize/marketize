import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { resolverUrlDoBanco } from './config.js';
import * as schema from './schema/index.js';

export type Banco = ReturnType<typeof criarBanco>;
export type Conexao = postgres.Sql;

/**
 * `prepare: false` é obrigatório com pooler em modo transaction: a conexão
 * física muda entre statements, e prepared statement nomeado não sobrevive
 * à troca.
 */
export function criarConexao(url: string = resolverUrlDoBanco()): Conexao {
  return postgres(url, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  });
}

export function criarBanco(conexao: Conexao = criarConexao()) {
  return drizzle(conexao, { schema, casing: 'snake_case' });
}
