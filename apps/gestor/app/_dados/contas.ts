import 'server-only';

import { cache } from 'react';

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
    // A taxa depende do ciclo de cobrança, que entra com as telas de dinheiro.
    // Enquanto não entra, a coluna diz que não sabe em vez de inventar um
    // número — valor errado sobre taxa é pior que coluna vazia.
    feeAplicado: SEM_DADO,
    faixaDeFee: SEM_DADO,
    desde: emData(linha.criadaEm),
  };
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
