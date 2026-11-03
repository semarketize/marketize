/**
 * O domínio: os tipos do produto e os seletores puros sobre eles.
 *
 * **Veio de `packages/fixtures`, e a mudança de endereço é o ponto.** Aquele
 * pacote declara no próprio índice que será apagado quando a origem real
 * existir — e tipo e seletor não podem morrer junto com o dado falso. Eles são
 * o contrato entre as telas e de onde quer que o dado venha.
 *
 * A regra que define o que entra aqui: **nenhum import de valor.** Só tipos e
 * funções puras. É o que permite um componente `'use client'` importar daqui
 * sem arrastar dado nenhum para o navegador.
 */
export type {
  Aula,
  Campanha,
  CicloDeInvestimento,
  Conta,
  Criativo,
  Curso,
  EntradaDeAtividade,
  DesfechoDaIntencao,
  Excecao,
  ExcecaoNoHistorico,
  EntradaDeAuditoria,
  EstadoDaCampanha,
  EstadoDaConta,
  EstadoDePublicacao,
  LeiturasDaCampanha,
  LinhaDoCalculo,
  Marca,
  Agente,
  CampanhaPrevista,
  MetricasDoPeriodo,
  MetricasPorPeriodo,
  PlanoDeMidia,
  Modulo,
  Notificacao,
  ObjetivoDeCampanha,
  Oferta,
  OrigemDaNotificacao,
  Operador,
  Perfil,
  PeriodoDeRelatorio,
  PostDoInstagram,
  ProgressoDoAluno,
  Solicitacao,
  TipoDeOferta,
  VerbaSemTaxa,
} from './tipos';

export { FILTROS_DO_SUPORTE } from './suporte';
export type {
  ContaNoSuporte,
  ConversaAbertaNoSuporte,
  ConversaNaListaDoSuporte,
  EventoNoSuporte,
  FalaNoSuporte,
  FiltroDoSuporte,
} from './suporte';

export { ROTULO_DO_PERIODO, diagnosticar, leiturasDe, valorEmReais, emJanela } from './metricas';
export type { Diagnostico } from './metricas';

export {
  acharAula,
  aulaConcluida,
  aulasDoCurso,
  cursosEmAndamentoEm,
  cursosRecentesEm,
  duracaoDoCurso,
  progressoDoCurso,
  retomarEm,
  vizinhas,
} from './cursos';
export type { AulaNoCurso } from './cursos';
