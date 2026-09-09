export { criarBanco, criarConexao } from './client.js';
export type { Banco, Conexao } from './client.js';
export { comContexto } from './contexto.js';
export type { ContextoDeRequisicao, BancoComContexto } from './contexto.js';
export { resolverUrlDoBanco, ambienteAtual, ConfiguracaoInvalida } from './config.js';
export * as schema from './schema/index.js';
export { auditoriaEm } from './audit/auditoria-em-postgres.js';
export * as acessoDeOperador from './acesso-operador.js';
export type { Operador } from './acesso-operador.js';
