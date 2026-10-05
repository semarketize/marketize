import type { LeiturasDaCampanha, MetricasDoPeriodo, PeriodoDeRelatorio } from './tipos';

/**
 * Seletores sobre as métricas de um período. **Nenhum import de valor** — é a
 * mesma regra de `cursos-puros.ts`, e pelo mesmo motivo: um componente
 * `'use client'` pode importar daqui sem arrastar dado junto.
 */

/**
 * `"R$ 612,40"` para `612.4`.
 *
 * Existe porque o fixture guarda dinheiro já formatado, e somar string é
 * impossível. **Não sobrevive ao backend** — lá o valor chega como
 * `numeric(14,2)` e a formatação acontece só na borda da tela. Por isso a
 * função mora aqui, no pacote que será apagado, e não no design system.
 */
export function valorEmReais(texto: string): number {
  const limpo = texto.replace(/[^\d,]/g, '').replace(',', '.');
  const numero = Number.parseFloat(limpo);
  return Number.isFinite(numero) ? numero : 0;
}

/**
 * As três divisões que transformam contagem em diagnóstico.
 *
 * Cada denominador zero devolve zero em vez de `NaN` ou `Infinity`: uma
 * campanha que ainda não teve impressão nenhuma é o caso normal do primeiro
 * dia, e `NaN%` na tela é a forma mais rápida de alguém concluir que o número
 * está quebrado.
 */
export function leiturasDe(metricas: MetricasDoPeriodo): LeiturasDaCampanha {
  const { alcance, impressoes, cliques, resultados } = metricas;

  return {
    frequencia: alcance > 0 ? impressoes / alcance : 0,
    ctr: impressoes > 0 ? cliques / impressoes : 0,
    conversao: cliques > 0 ? resultados / cliques : 0,
  };
}

/**
 * O que está atrapalhando a campanha, se é que há algo — em uma frase, no
 * vocabulário de quem tem padaria.
 *
 * **Uma só, a mais grave.** Listar quatro diagnósticos ao mesmo tempo devolve
 * à pessoa a tarefa de decidir qual importa, que é exatamente a tarefa que ela
 * não sabe fazer e por isso contratou a Marketize. A ordem abaixo é de causa
 * para efeito: frequência alta explica custo subindo; sem isso, CTR baixo
 * explica alcance desperdiçado; sem isso, conversão baixa explica clique que
 * não vira contato.
 *
 * Os cortes — 3 vezes, 1%, 5% — são convenções de mercado para mídia local, e
 * viram configuração no dia em que o agente calcular isso de verdade. Aqui
 * são explícitos justamente para não passarem por verdade absoluta.
 */
export type Diagnostico = {
  /** O que está acontecendo, sem termo técnico. */
  achado: string;
  /** O que fazer a respeito. */
  saida: string;
};

export function diagnosticar(metricas: MetricasDoPeriodo): Diagnostico | undefined {
  const { frequencia, ctr, conversao } = leiturasDe(metricas);

  // Campanha sem entrega não tem diagnóstico — tem espera. Inventar um achado
  // para zero impressão é afirmar causa sobre efeito que não aconteceu.
  if (metricas.impressoes === 0) return undefined;

  if (frequencia >= 3) {
    return {
      achado: `O mesmo anúncio já apareceu ${frequencia.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes para cada pessoa.`,
      saida: 'Ampliar o público costuma segurar o custo melhor do que aumentar a verba.',
    };
  }

  if (ctr < 0.01) {
    return {
      achado: 'Muita gente viu e quase ninguém clicou.',
      saida: 'O ponto aqui é a arte ou a oferta, não o público — vale testar outro criativo.',
    };
  }

  if (conversao > 0 && conversao < 0.05) {
    return {
      achado: 'As pessoas clicam, mas param antes de entrar em contato.',
      saida: 'Normalmente é o que o anúncio promete e a página não cumpre.',
    };
  }

  return undefined;
}

/**
 * Como cada período se chama na tela.
 *
 * Vocabulário do produto, não dado de cliente: a mesma frase vale para todo
 * mundo, e ela precisa sobreviver ao dia em que as fixtures forem apagadas.
 */
/** O rótulo de cada janela, para a tela não remontar a frase à mão. */
export const ROTULO_DO_PERIODO: Record<PeriodoDeRelatorio, string> = {
  hoje: 'hoje',
  '7dias': 'últimos 7 dias',
  '30dias': 'últimos 30 dias',
  mes: 'este mês',
};

/**
 * A janela como complemento de uma frase, não como rótulo solto.
 *
 * `ROTULO_DO_PERIODO` devolve sintagma nominal — "últimos 7 dias", "este mês"
 * —, e emendá-lo direto num particípio come a preposição: "investidos últimos
 * 7 dias". Vive aqui, ao lado do rótulo que ela complementa, porque a segunda
 * tela a escrever isso escreveu errado de novo: a primeira correção ficou
 * presa num arquivo e a regra não viajou junto.
 *
 * A faixa escolhida à mão já vem com "de … até …" e dispensa o "nos"; o estado
 * "escolha as datas" não é janela nenhuma.
 */
export function emJanela(janela: string): string {
  return /^(de |escolha)/.test(janela) ? janela : `nos ${janela}`;
}
