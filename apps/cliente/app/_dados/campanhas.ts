import 'server-only';

import {
  CAMPANHAS,
  CICLO_DEMO,
  METRICAS_POR_PERIODO,
  OBJETIVOS,
  VERBA_SEM_TAXA_DEMO,
} from '@marketize/fixtures';
import type {
  Campanha,
  CicloDeInvestimento,
  MetricasPorPeriodo,
  ObjetivoDeCampanha,
  VerbaSemTaxa,
} from '@marketize/core/dominio';

export async function campanhas(): Promise<Campanha[]> {
  return CAMPANHAS;
}

export async function campanha(id: string): Promise<Campanha | undefined> {
  return CAMPANHAS.find((c) => c.id === id);
}

/** Os objetivos que o assistente oferece ao criar campanha. */
export async function objetivos(): Promise<ObjetivoDeCampanha[]> {
  return OBJETIVOS;
}

/**
 * As métricas por recorte de tempo, e dentro de cada um, por campanha.
 *
 * Nessa ordem porque é a ordem da pergunta: a tela tem um seletor de período
 * e quer "o que aconteceu nos últimos 7 dias" de todas as campanhas de uma
 * vez. O índice invertido obrigaria a varrer campanha por campanha para montar
 * a mesma resposta.
 */
export async function metricasPorPeriodo(): Promise<MetricasPorPeriodo> {
  return METRICAS_POR_PERIODO;
}

/**
 * O ciclo de investimento do mês.
 *
 * É daqui que sai a faixa da taxa (ADR-0009) — e **o cálculo não mora aqui**:
 * ele é `packages/core/src/taxa/`, porque precisa rodar igual na tela e no
 * servidor.
 */
export async function cicloAtual(): Promise<CicloDeInvestimento> {
  return CICLO_DEMO;
}

/** Verba com a gestão já paga, se houver. Consumida antes de qualquer cobrança nova. */
export async function verbaSemTaxa(): Promise<VerbaSemTaxa | undefined> {
  return VERBA_SEM_TAXA_DEMO;
}
