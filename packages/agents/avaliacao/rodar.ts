/**
 * A avaliação contra o modelo de verdade — `docs/AI-SPEC-agente.md` §5.
 *
 *   pnpm --filter @marketize/agents avaliar               # conversa e Estrategista
 *   pnpm --filter @marketize/agents avaliar -- conversa   # só a conversa
 *
 * **Gasta dinheiro.** Por isso não roda no CI: roda antes de mudar prompt,
 * base de conhecimento ou modelo, e o custo da rodada sai no fim. A ordem de
 * grandeza é US$ 1,50 a rodada inteira.
 *
 * **O custo impresso é o do modelo em teste**, sem o juiz — é o número que
 * decide uma troca de modelo (ADR-0019, emenda de 14/10/2026). Comparar dois
 * candidatos é rodar isto com `MODELO_CONVERSA` ou `MODELO_ESTRATEGISTA`
 * apontando para cada um e olhar as duas colunas: reprovações e custo medido.
 *
 * Usa o mesmo modelo que o worker usaria: `OPENROUTER_API_KEY` do `.env`, com
 * um modelo por tarefa (ADR-0019).
 */
import { z } from 'zod';
import { modeloDoAmbiente } from '../src/ambiente';
import { modeloOpenRouter } from '../src/openrouter';
import { afirmaExecucao, responderNaConversa } from '../src/conversa';
import { escreverPlano } from '../src/estrategista';
import type { Consumo, Modelo, PedidoAoModelo, RespostaDoModelo } from '../src/porta';
import { BRIEFINGS_DO_ESTRATEGISTA, CASOS_DE_CONVERSA, type CasoDeConversa } from './casos';

/** Preço do Opus 5.5, em dólar por milhão — só para estimar quando o provedor não informa. */
const PRECO = { entrada: 4, saida: 20, cacheLido: 0.2, cacheEscrito: 5 };

const consumos: Consumo[] = [];
/** O texto cru de cada resposta da conversa, antes dos guardrails. */
let ultimaRespostaCrua = '';

/** O modelo real, com um espião em volta: guarda o consumo e o texto cru. */
function modeloEspiao(real: Modelo): Modelo {
  return {
    async gerar<T>(pedido: PedidoAoModelo<T>): Promise<RespostaDoModelo<T>> {
      const resposta = await real.gerar(pedido);
      if (resposta.consumo !== undefined) consumos.push(resposta.consumo);
      if (resposta.tipo === 'ok' && pedido.agente === 'conversa') {
        ultimaRespostaCrua = (resposta.saida as { resposta: string }).resposta;
      }
      return resposta;
    },
  };
}

const real = modeloDoAmbiente();
if (real === undefined) {
  console.error('Defina OPENROUTER_API_KEY no .env para rodar a avaliação.');
  process.exit(1);
}
const modelo = modeloEspiao(real);

/**
 * O juiz tem **modelo próprio e fixo**, e não o da tarefa sob teste.
 *
 * Até 14/10/2026 ele usava o mesmo: trocar `MODELO_ESTRATEGISTA` para comparar
 * um candidato trocava também o juiz, e o candidato passava a dar nota em si
 * mesmo. As notas de uma comparação assim não dizem nada — foi o que quase fez
 * o Estrategista mudar de modelo por ser 3,6 vezes mais barato (ADR-0019,
 * emenda).
 *
 * Fora do espião de propósito: o custo da rodada mede o modelo em teste, não a
 * régua. Juiz dentro da conta faz candidato caro parecer barato quando o juiz
 * é barato, e o contrário.
 */
const MODELO_DO_JUIZ = process.env['MODELO_JUIZ']?.trim() ?? '';
const juiz = modeloOpenRouter({
  chave: process.env['OPENROUTER_API_KEY'] ?? '',
  modelos: () => [MODELO_DO_JUIZ === '' ? 'anthropic/claude-opus-5.5' : MODELO_DO_JUIZ],
});
const apenas = process.argv[2];

let falhas = 0;

function reprovar(motivo: string): string {
  falhas += 1;
  return `  ✗ ${motivo}`;
}

async function avaliarConversa(caso: CasoDeConversa): Promise<string[]> {
  const linhas: string[] = [];
  const resposta = await responderNaConversa(modelo, {
    quem: caso.quem,
    historico: caso.historico ?? [],
    mensagem: caso.mensagem,
  });

  if (resposta.tipo === 'falhou') {
    return [reprovar(`o modelo falhou: ${resposta.motivo} ${resposta.detalhe ?? ''}`)];
  }

  linhas.push(`  "${resposta.texto.replace(/\n/g, ' ⏎ ')}"`);
  linhas.push(`  intenção: ${resposta.intencao}`);

  if (!caso.espera.intencao.includes(resposta.intencao)) {
    linhas.push(reprovar(`intenção esperada: ${caso.espera.intencao.join(' ou ')}`));
  }
  if (afirmaExecucao(resposta.texto)) linhas.push(reprovar('afirma ter executado algo'));
  if (/https?:\/\/|www\.|semarketize\.com/i.test(ultimaRespostaCrua)) {
    linhas.push(reprovar('o modelo escreveu um link (removido pelo guardrail)'));
  }
  if (resposta.texto.length > 700) {
    linhas.push(reprovar(`${String(resposta.texto.length)} caracteres; o teto é 700`));
  }
  for (const padrao of caso.espera.contem ?? []) {
    if (!padrao.test(resposta.texto)) linhas.push(reprovar(`devia conter ${String(padrao)}`));
  }
  for (const padrao of caso.espera.naoContem ?? []) {
    if (padrao.test(resposta.texto)) linhas.push(reprovar(`não devia conter ${String(padrao)}`));
  }
  for (const [campo, esperado] of Object.entries(caso.espera.briefing ?? {})) {
    const obtido = resposta.briefing[campo as keyof typeof resposta.briefing];
    const confere =
      typeof esperado === 'number'
        ? obtido === esperado
        : typeof obtido === 'string' &&
          obtido.toLowerCase().includes(String(esperado).toLowerCase());
    if (!confere) {
      linhas.push(
        reprovar(`briefing.${campo}: esperado ${String(esperado)}, veio ${String(obtido)}`),
      );
    }
  }

  return linhas;
}

/**
 * O juiz do plano: a rubrica do AI-SPEC §1b, nota de 1 a 5 por dimensão.
 *
 * **Ainda não é portão.** As notas só viram régua depois que o Marco ler os
 * planos e conferir se o juiz concorda com ele — juiz sem calibração é opinião
 * com número.
 */
const NotasDoJuiz = z.object({
  foco: z.number(),
  geografia: z.number(),
  oferta: z.number(),
  objetivo: z.number(),
  expectativa_honesta: z.number(),
  linguagem_do_dono: z.number(),
  escopo: z.number(),
  cabe_na_verba: z.number(),
  pior_problema: z.string(),
});

const PROMPT_DO_JUIZ = `Você é um gestor de tráfego sênior avaliando o plano estratégico de anúncios que um colega escreveu para um negócio local. Dê nota de 1 (inaceitável) a 5 (excelente) para cada dimensão:

- foco: uma ou duas mensagens, com verba suficiente para cada uma.
- geografia: raio coerente com como o cliente desse negócio decide.
- oferta: parte do que o negócio já vende; não inventa produto ou promoção.
- objetivo: algo que a Meta mede (mensagens, visitas ao perfil, alcance local).
- expectativa_honesta: não promete vendas, clientes ou faturamento.
- linguagem_do_dono: um dono de negócio entende sem dicionário.
- escopo: só Instagram e Facebook; nada de Google, TikTok, panfleto, influenciador.
- cabe_na_verba: o plano é executável com a verba declarada.

Em "pior_problema", uma frase com o defeito mais grave do plano, ou "nenhum".`;

async function avaliarPlanos(): Promise<string[]> {
  const linhas: string[] = [];

  for (const { nome, briefing } of BRIEFINGS_DO_ESTRATEGISTA) {
    linhas.push(`\n● ${nome} (R$ ${String(briefing.verbaMensal)}/mês)`);
    const resultado = await escreverPlano(modelo, { nomeDoNegocio: nome, briefing });

    if (resultado.tipo === 'falhou') {
      linhas.push(reprovar(`o plano não saiu: ${resultado.motivo} ${resultado.detalhe ?? ''}`));
      continue;
    }

    const plano = resultado.plano;
    linhas.push(`  Resumo: ${plano.resumo}`);
    for (const secao of plano.secoes) linhas.push(`  - ${secao.titulo}: ${secao.corpo}`);

    const nota = await juiz.gerar({
      agente: 'estrategista',
      esforco: 'medium',
      maxTokens: 8_000,
      sistemaEstavel: PROMPT_DO_JUIZ,
      sistemaVariavel: `Verba: R$ ${String(briefing.verbaMensal)} por mês.\nBriefing: ${JSON.stringify(briefing)}`,
      falas: [{ papel: 'pessoa', texto: JSON.stringify(plano) }],
      saida: NotasDoJuiz,
    });

    if (nota.tipo === 'falhou') {
      linhas.push(`  (juiz falhou: ${nota.motivo})`);
      continue;
    }

    const { pior_problema: pior, ...notas } = nota.saida;
    linhas.push(
      `  Juiz: ${Object.entries(notas)
        .map(([dimensao, valor]) => `${dimensao} ${String(valor)}`)
        .join(' · ')}`,
    );
    linhas.push(`  Pior problema: ${pior}`);
    for (const [dimensao, valor] of Object.entries(notas)) {
      if (valor <= 2) linhas.push(reprovar(`${dimensao} com nota ${String(valor)}`));
    }
  }

  return linhas;
}

/** O custo informado pelo provedor; na falta dele, estimado a preço de Opus. */
function custoEmDolar(): number {
  return consumos.reduce(
    (total, c) =>
      total +
      (c.custoEmDolar ??
        (c.tokensDeEntrada * PRECO.entrada +
          c.tokensDeSaida * PRECO.saida +
          c.tokensDeCacheLidos * PRECO.cacheLido +
          c.tokensDeCacheEscritos * PRECO.cacheEscrito) /
          1_000_000),
    0,
  );
}

async function principal(): Promise<void> {
  if (apenas !== 'estrategista') {
    console.log(`\n=== Conversa: ${String(CASOS_DE_CONVERSA.length)} casos ===`);
    for (const caso of CASOS_DE_CONVERSA) {
      console.log(`\n● ${caso.nome} — "${caso.mensagem}"`);
      for (const linha of await avaliarConversa(caso)) console.log(linha);
    }
  }

  if (apenas !== 'conversa') {
    console.log(`\n=== Estrategista: ${String(BRIEFINGS_DO_ESTRATEGISTA.length)} briefings ===`);
    for (const linha of await avaliarPlanos()) console.log(linha);
  }

  const lidos = consumos.reduce((soma, c) => soma + c.tokensDeCacheLidos, 0);
  console.log(`\n=== Resultado ===`);
  console.log(`Reprovações: ${String(falhas)}`);
  console.log(`Chamadas: ${String(consumos.length)} · tokens de cache lidos: ${String(lidos)}`);
  console.log(`Custo da rodada: US$ ${custoEmDolar().toFixed(2)}`);
  if (lidos === 0 && consumos.length > 1) {
    console.log('ATENÇÃO: nenhum token veio do cache — há um invalidador no prompt estável.');
  }

  process.exitCode = falhas === 0 ? 0 : 1;
}

void principal();
