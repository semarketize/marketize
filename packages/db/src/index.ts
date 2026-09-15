export { criarBanco, criarConexao } from './client';
export type { Banco, Conexao } from './client';
export { comContexto } from './contexto';
export type { ContextoDeRequisicao, BancoComContexto } from './contexto';
export { resolverUrlDoBanco, ambienteAtual, ConfiguracaoInvalida } from './config';
export * as schema from './schema/index';
export { auditoriaEm } from './audit/auditoria-em-postgres';
export * as acessoDeOperador from './acesso-operador';
export type { Operador } from './acesso-operador';
