/**
 * A Meta Ads — ADR-0020.
 *
 * Este pacote é adaptador, não domínio: ele fala o protocolo da Graph API e
 * nada mais. Quem decide criar é o worker, depois do SIM do cliente e do
 * interruptor; quem guarda o token é o banco, cifrado por `cifra.ts`. O
 * modelo de linguagem nunca chega aqui (ADR-0004 §2).
 */
export { criarGraph, classificar, ErroDaMeta, type Graph, type TipoDeErroDaMeta } from './graph';
export { cifrar, decifrar } from './cifra';
export {
  PERMISSOES,
  urlDeAutorizacao,
  trocarCodigo,
  estender,
  inspecionar,
  revogarAcesso,
  type AppDeLogin,
  type TokenRecebido,
  type TokenInspecionado,
} from './oauth';
export {
  contasDeAnuncio,
  paginas,
  postsDoInstagram,
  chaveDaCidade,
  chaveDoCep,
  type ContaDeAnuncio,
  type Pagina,
  type PostDoInstagram,
} from './descoberta';
export {
  OBJETIVOS,
  RAIO_MINIMO_DA_CIDADE_KM,
  raioValido,
  subirCampanha,
  apagarCampanha,
  pausar,
  retomar,
  TetoNaoConfere,
  type Objetivo,
  type Local,
  type Criativo,
  type EspecificacaoDaCampanha,
  type Progresso,
} from './campanha';
export { MARCA, nomeNaMeta, nomeDoNivel, type DadosDoNome } from './nomenclatura';
export {
  metricasDaCampanha,
  estadoNaMeta,
  type Metricas,
  type PeriodoDasMetricas,
  type EstadoNaMeta,
} from './metricas';
