/**
 * Autenticação — T0.11.
 *
 * O port e o adapter que o ADR-0001 pede. Nenhum app importa SDK de
 * fornecedor: importa daqui.
 */
export type { PortDeAutenticacao, Sessao, SessaoLida, PapelDeSessao } from './port';
export { criarPortDeSessao, SegredoAusente, VALIDADE_PADRAO_EM_DIAS } from './selo';
export { NOME_DO_COOKIE, NOME_DO_COOKIE_DO_GESTOR, opcoesDoCookie } from './cookie';
export {
  hashDeSenha,
  senhaConfere,
  valeReforcar,
  MINIMO_DE_CARACTERES,
  SenhaInvalida,
  FormatoDeHashDesconhecido,
} from './senha';
