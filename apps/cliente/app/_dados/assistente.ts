import 'server-only';

import type { Campanha, MetricasPorPeriodo } from '@marketize/core/dominio';
import { campanhas, metricasPorPeriodo } from './campanhas';
import { conta } from './negocio';

/**
 * O que o agente vê quando responde pelo portal — ADR-0017 §6.
 *
 * **Monta-se aqui, e não no componente**, pela mesma razão que todo o resto de
 * `_dados/` existe: é daqui que o `comContexto()` vai sair quando houver
 * banco, e um contexto montado na tela seria o caminho privilegiado que o
 * isolamento existe para não ter. O agente não ganha porta própria para os
 * dados; ele usa a mesma que as telas.
 *
 * **Só a conta da sessão.** Um bug aqui não pode virar vazamento entre
 * clientes, e por isso a função não recebe `accountId` de quem chama — ela
 * resolve a conta do mesmo jeito que as telas resolvem.
 */
export type ContextoDoAssistente = {
  negocio: string;
  cidade: string;
  campanhas: Campanha[];
  metricas: MetricasPorPeriodo;
};

export async function contextoDoAssistente(): Promise<ContextoDoAssistente> {
  const [CONTA, LISTA, METRICAS] = await Promise.all([conta(), campanhas(), metricasPorPeriodo()]);

  return {
    negocio: CONTA.nome,
    cidade: CONTA.cidade,
    campanhas: LISTA,
    metricas: METRICAS,
  };
}
