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

/**
 * **Dado de exemplo só fora de produção** (12/10/2026). Em produção, até a
 * leitura das campanhas da Meta chegar ao portal, a lista é vazia — e a tela
 * mostra o estado de quem está começando, nunca a campanha de outra pessoa.
 */
const DADO_DE_EXEMPLO = process.env.NODE_ENV !== 'production';

export async function campanhas(): Promise<Campanha[]> {
  return DADO_DE_EXEMPLO ? CAMPANHAS : [];
}

export async function campanha(id: string): Promise<Campanha | undefined> {
  return DADO_DE_EXEMPLO ? CAMPANHAS.find((c) => c.id === id) : undefined;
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
  if (DADO_DE_EXEMPLO) return METRICAS_POR_PERIODO;
  // Os mesmos períodos, sem campanha nenhuma em cada um.
  return Object.fromEntries(
    Object.keys(METRICAS_POR_PERIODO).map((periodo) => [periodo, {}]),
  ) as MetricasPorPeriodo;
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
