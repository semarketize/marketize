import 'server-only';

import { CAMPANHAS, METRICAS_POR_PERIODO } from '@marketize/fixtures';
import type { Campanha, MetricasPorPeriodo } from '@marketize/core/dominio';

/** As campanhas de uma conta. O filtro mora aqui porque amanhã ele é um `where`. */
export async function campanhasDaConta(contaId: string): Promise<Campanha[]> {
  return CAMPANHAS.filter((c) => c.contaId === contaId);
}

/** As métricas por recorte de tempo, e dentro de cada um, por campanha. */
export async function metricasPorPeriodo(): Promise<MetricasPorPeriodo> {
  return METRICAS_POR_PERIODO;
}
