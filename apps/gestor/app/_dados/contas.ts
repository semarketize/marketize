import 'server-only';

import { cache } from 'react';

import { faixaDe } from '@marketize/core/taxa';
import type { Conta, EstadoDaConta } from '@marketize/core/dominio';
import { carteira, type ContaNaCarteira } from '@marketize/db';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * A carteira inteira, do banco.
 *
 * É aqui que o gestor difere do cliente de forma mais visível: lá uma função
 * de conta devolve **a** conta da sessão; aqui devolve todas. A consulta mora
 * em `@marketize/db` — ela lê dado de toda conta do produto, e esse é o
 * caminho que precisa estar coberto por teste contra Postgres real. Aqui só se
 * traduz para o que a tela desenha.
 *
 * `listarContas`, por dentro, grava a leitura em `audit_log` na mesma
 * transação. É o que faz os seis textos de tela sobre auditoria deixarem de
 * ser promessa.
 */

/** O vazio honesto. Em produção a tela mostra isto, nunca o exemplo. */
const SEM_DADO = '—';

/**
 * **Uma leitura de carteira por requisição**, pelo `cache()` do React.
 *
 * Não é só economia de consulta: `listarContas` grava `operador.listou_contas`
 * na mesma transação, e uma aba de conta chama isto por dois caminhos (quem
 * resolve "qual conta é" e quem nomeia a conta de cada linha). Sem o `cache()`
 * abrir uma aba deixa duas linhas idênticas na trilha, e duas linhas para o
 * mesmo acesso não respondem nada além do que a primeira já respondeu.
 *
 * Por requisição, nunca entre requisições: o `cache()` do React morre com o
 * render, então nenhum operador vê a carteira que o outro leu.
 */
export const contas = cache(async (): Promise<Conta[]> => {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];
  return (await carteira(banco(), operador)).map(paraTela);
});

export type ResumoDaCarteira = {
  contas: number;
  /** Com ao menos uma campanha no ar agora. */
  ativas: number;
  /** Verba taxável declarada no ciclo corrente, somada. Já formatada. */
  verbaSobGestao: string;
  /** Taxa de gestão cobrada no ciclo, somada. Já formatada. */
  feeDoCiclo: string;
  /** A fração média efetiva — fee sobre verba. `—` quando não houve verba. */
  feeMedio: string;
  /** O mês por extenso, para o apoio do cartão. */
  mes: string;
};

/**
 * Os números do topo de `/contas`.
 *
 * **Eram dois literais na página**: `R$ 8.550,00` e `R$ 1.653,50`, com o apoio
 * dizendo "setembro". Ficavam parados enquanto a tabela embaixo mudava — e um
 * número de dinheiro que não acompanha a lista ao lado é pior que número
 * nenhum.
 *
 * Soma em reais, a partir de `ContaNaCarteira`, e não dos textos já
 * formatados da tabela: somar `"R$ 1.500,00"` exige desmontar a formatação, e
 * é onde o centavo se perde.
 */
export async function resumoDaCarteira(): Promise<ResumoDaCarteira> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return VAZIO;

  const linhas = await carteira(banco(), operador);
  const verba = linhas.reduce((total, l) => total + l.verbaTaxavelNoCicloEmReais, 0);
  const fee = linhas.reduce((total, l) => total + l.taxaPagaNoCicloEmReais, 0);
  const competencia = linhas[0]?.competencia;

  return {
    contas: linhas.length,
    ativas: linhas.filter((l) => l.campanhasNoAr > 0).length,
    verbaSobGestao: verba > 0 ? emReais(verba) : SEM_DADO,
    feeDoCiclo: fee > 0 ? emReais(fee) : SEM_DADO,
    // A média efetiva, e não a faixa: com contas em faixas diferentes, nenhuma
    // faixa descreve a carteira. Zero de verba não tem média — dividir por
    // zero ali viraria `NaN%` na tela.
    feeMedio: verba > 0 ? `${((fee / verba) * 100).toFixed(1).replace('.', ',')}% médio` : SEM_DADO,
    mes: competencia === undefined ? SEM_DADO : mesPorExtenso(competencia),
  };
}

const VAZIO: ResumoDaCarteira = {
  contas: 0,
  ativas: 0,
  verbaSobGestao: SEM_DADO,
  feeDoCiclo: SEM_DADO,
  feeMedio: SEM_DADO,
  mes: SEM_DADO,
};

/** `2026-10-01` vira `outubro`. O ano fica de fora: o cartão é do ciclo corrente. */
function mesPorExtenso(competencia: string): string {
  return new Date(`${competencia}T12:00:00-03:00`).toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    month: 'long',
  });
}

/** `undefined` para id inexistente. Quem chama decide entre 404 e outra saída. */
export async function conta(id: string): Promise<Conta | undefined> {
  return (await contas()).find((c) => c.id === id);
}

/**
 * A carteira indexada por id, para listas que nomeiam a conta de cada linha.
 *
 * Existe para matar o N+1 antes de ele nascer: a fila e a atividade global
 * desenham dezenas de linhas, cada uma precisando do nome e do avatar da sua
 * conta. Uma busca por linha é uma consulta por linha; isto é uma, e o
 * `Map.get` depois é de graça.
 */
export async function contasPorId(): Promise<Map<string, Conta>> {
  return new Map((await contas()).map((c) => [c.id, c]));
}

/**
 * A jornada do banco para o estado que a tela conhece.
 *
 * `bloqueada` ganha de tudo: uma conta suspensa que rodou campanha ontem não é
 * "ativa" para quem opera — é a primeira coisa a resolver, e mostrá-la como
 * ativa esconderia justamente o que precisa de atenção.
 */
const ESTADO_DA_JORNADA = {
  cadastrada: 'cadastrada',
  contexto_completo: 'contexto_completo',
  plano_pronto: 'plano_estrategico_pronto',
  ativando: 'ativando',
  ativa: 'ativa',
} as const satisfies Record<ContaNaCarteira['jornada'], EstadoDaConta>;

function paraTela(linha: ContaNaCarteira): Conta {
  return {
    id: linha.id,
    nome: linha.nome,
    segmento: linha.segmento ?? SEM_DADO,
    cidade: linha.ondeFica ?? SEM_DADO,
    estado: ESTADO_DA_JORNADA[linha.jornada],
    verbaMensal: linha.verbaMensalEmReais === null ? SEM_DADO : emReais(linha.verbaMensalEmReais),
    // **Estas duas diziam `—` para toda conta**, e placeholder é dado
    // demonstrativo com outro nome. Agora saem do ciclo corrente: o que foi
    // cobrado de taxa este mês, e em que faixa o acumulado caiu.
    //
    // Conta sem movimento no ciclo continua com `—`, e aí é verdade: não
    // houve taxa, e a faixa de um acumulado zero não existe.
    feeAplicado:
      linha.taxaPagaNoCicloEmReais > 0 ? emReais(linha.taxaPagaNoCicloEmReais) : SEM_DADO,
    faixaDeFee: faixaPorExtenso(linha.verbaTaxavelNoCicloEmReais),
    desde: emData(linha.criadaEm),
  };
}

/**
 * A faixa em que o acumulado do ciclo caiu, por extenso.
 *
 * **Pelo acumulado, nunca por uma cobrança isolada** — é o invariante do
 * ADR-0009, e é o mesmo `faixaDe` que a cobrança usa. Reimplementar a tabela
 * aqui seria a tela e o cálculo discordando sobre em que faixa o cliente está.
 *
 * Acumulado zero não tem faixa: o cliente não investiu nada este mês, e
 * mostrar "40%" ali anunciaria uma cobrança que não existe. Acima de R$ 1
 * milhão a tabela não tem percentual publicado — é encaminhamento comercial, e
 * a tela diz isso em vez de inventar um número.
 */
function faixaPorExtenso(acumuladoEmReais: number): string {
  if (acumuladoEmReais <= 0) return SEM_DADO;
  const pontosBase = faixaDe(Math.round(acumuladoEmReais * 100));
  if (pontosBase === undefined) return 'negociada';
  return `${(pontosBase / 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

/**
 * A data como a tela a escreve — `12/03/2026`, o formato das fixtures que esta
 * coluna substituiu.
 *
 * `Conta.desde` é `string` já formatada, e o ISO cru estava vazando para o
 * cabeçalho da conta: "cliente desde 2026-10-06T16:32:54.381Z". Fuso fixado
 * porque a Hostinger roda em UTC, e uma conta criada às 21h de São Paulo
 * apareceria como do dia seguinte.
 */
function emData(quando: Date): string {
  return quando.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function emReais(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
