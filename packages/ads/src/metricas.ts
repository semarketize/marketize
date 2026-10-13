import type { Objetivo } from './campanha';
import type { Graph } from './graph';

/**
 * Os números de uma campanha nossa, lidos da Meta — B9.
 *
 * **Uma campanha por vez, pelo id que nós mesmos gravamos.** O invariante
 * proíbe varredura completa da conta de anúncio; aqui não há varredura: são
 * as campanhas que o SIM subiu, e só elas. A ingestão incremental por
 * watermark (Fase 5) entra quando o volume pedir, e esta leitura passa a ser
 * o que ela grava.
 */

export type PeriodoDasMetricas = 'hoje' | '7dias' | '30dias' | 'mes' | 'tudo';

const PRESET: Record<PeriodoDasMetricas, string> = {
  hoje: 'today',
  '7dias': 'last_7d',
  '30dias': 'last_30d',
  mes: 'this_month',
  tudo: 'maximum',
};

export type Metricas = {
  /** Na moeda da conta de anúncio, em centavos inteiros. */
  gastoEmCentavos: number;
  alcance: number;
  impressoes: number;
  cliques: number;
  /** O que o objetivo da campanha conta como resultado. */
  resultados: number;
};

/**
 * O que conta como resultado de cada objetivo.
 *
 * **A validar na primeira campanha real (T0.2)**, como os nomes de
 * `OBJETIVOS`: o tipo de ação que a Meta devolve para a conversa iniciada é o
 * documentado, mas ninguém leu ainda uma resposta de verdade desta conta.
 * Sem a ação na resposta, o resultado é zero — nunca um número inventado.
 */
const ACAO_DO_RESULTADO: Record<Objetivo, string | 'alcance' | 'cliques'> = {
  mensagens: 'onsite_conversion.messaging_conversation_started_7d',
  alcance: 'alcance',
  visitas_ao_perfil: 'cliques',
};

type LinhaDeInsights = {
  spend?: string;
  reach?: string;
  impressions?: string;
  clicks?: string;
  actions?: { action_type?: string; value?: string }[];
};

const inteiro = (valor: string | undefined) => {
  const n = Number(valor ?? '0');
  return Number.isFinite(n) ? Math.round(n) : 0;
};

export async function metricasDaCampanha(
  graph: Graph,
  token: string,
  campanhaId: string,
  objetivo: Objetivo,
  periodo: PeriodoDasMetricas,
): Promise<Metricas> {
  const resposta = await graph.ler<{ data?: LinhaDeInsights[] }>(`${campanhaId}/insights`, token, {
    fields: 'spend,reach,impressions,clicks,actions',
    date_preset: PRESET[periodo],
  });
  const linha = resposta.data?.[0] ?? {};

  const alcance = inteiro(linha.reach);
  const cliques = inteiro(linha.clicks);
  const acao = ACAO_DO_RESULTADO[objetivo];
  const resultados =
    acao === 'alcance'
      ? alcance
      : acao === 'cliques'
        ? cliques
        : inteiro(linha.actions?.find((a) => a.action_type === acao)?.value);

  return {
    // `spend` vem em unidades da moeda ("12.34"): centavos aqui, na borda.
    gastoEmCentavos: Math.round(Number(linha.spend ?? '0') * 100) || 0,
    alcance,
    impressoes: inteiro(linha.impressions),
    cliques,
    resultados,
  };
}

/** O estado da campanha como a Meta o vê — quem pausou pelo Gerenciador também aparece. */
export type EstadoNaMeta = 'ativa' | 'pausada' | 'em_revisao' | 'encerrada' | 'com_problema';

export async function estadoNaMeta(
  graph: Graph,
  token: string,
  campanhaId: string,
): Promise<EstadoNaMeta> {
  const { effective_status: status } = await graph.ler<{ effective_status?: string }>(
    campanhaId,
    token,
    { fields: 'effective_status' },
  );
  switch (status) {
    case 'ACTIVE':
      return 'ativa';
    case 'PAUSED':
    case 'CAMPAIGN_PAUSED':
      return 'pausada';
    case 'IN_PROCESS':
    case 'PENDING_REVIEW':
    case 'PREAPPROVED':
      return 'em_revisao';
    case 'DELETED':
    case 'ARCHIVED':
      return 'encerrada';
    default:
      // WITH_ISSUES, DISAPPROVED, PENDING_BILLING_INFO e o que vier de novo:
      // a pessoa precisa olhar, e "ativa" seria dizer que está tudo bem.
      return 'com_problema';
  }
}
