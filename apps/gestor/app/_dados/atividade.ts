import 'server-only';

import type { EntradaDeAtividade } from '@marketize/core/dominio';
import { atividadeDosAgentes, type IntencaoDoAgente } from '@marketize/db';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * O que os agentes fizeram, em todas as contas.
 *
 * **Derivado do que já existe**, por decisão de 15/10/2026: a intenção que o
 * agente emitiu já está gravada em `planos_estrategicos`,
 * `propostas_de_campanha` com `campanhas`, e nas `excecoes` que ele abre sobre
 * si mesmo. Uma tabela nova seria uma quarta cópia de estado para manter em
 * dia, e cópia de estado é o que a carteira já existe para não ter.
 *
 * Custo, latência e taxa de erro por conta são **outra** pergunta — uma
 * chamada ao modelo não é uma intenção, e o agente de conversa chama o modelo
 * em toda mensagem sem emitir ação nenhuma. A tabela `chamadas_ao_modelo` é o
 * que responderia isso, e fica para depois do lançamento.
 */

/** Um dia. É a janela que a `/` do gestor promete no texto do número. */
export const JANELA_DA_HOME_EM_HORAS = 24;

export type OpcoesDaAtividade = {
  /** Só o que teve desfecho a partir daqui. Omitido, traz tudo até o limite. */
  desde?: Date;
  limite?: number;
};

export async function atividade({ desde, limite }: OpcoesDaAtividade = {}): Promise<
  EntradaDeAtividade[]
> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];

  const intencoes = await atividadeDosAgentes(banco(), operador, {
    ...(desde === undefined ? {} : { desde }),
    ...(limite === undefined ? {} : { limite }),
  });
  return intencoes.map(paraTela);
}

export async function atividadeDaConta(contaId: string): Promise<EntradaDeAtividade[]> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];

  const intencoes = await atividadeDosAgentes(banco(), operador, { accountId: contaId });
  return intencoes.map(paraTela);
}

/** A janela que a `/` usa, como `Date`. */
export function inicioDaJanelaDaHome(agora: Date = new Date()): Date {
  return new Date(agora.getTime() - JANELA_DA_HOME_EM_HORAS * 3_600_000);
}

/**
 * Fuso fixado, e não o do servidor: a Hostinger roda em UTC, e uma ação das
 * 21h de São Paulo apareceria como do dia seguinte.
 */
const FUSO = 'America/Sao_Paulo';

const NOME_DO_AGENTE = {
  estrategista: 'Estrategista',
  'gestor-de-midia': 'Gestor de Mídia',
} as const satisfies Record<IntencaoDoAgente['agente'], EntradaDeAtividade['agente']>;

function paraTela(intencao: IntencaoDoAgente): EntradaDeAtividade {
  return {
    id: intencao.id,
    contaId: intencao.accountId,
    agente: NOME_DO_AGENTE[intencao.agente],
    acao: intencao.acao,
    detalhe: intencao.detalhe,
    quando: intencao.quando.toLocaleString('pt-BR', {
      timeZone: FUSO,
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    desfecho: intencao.desfecho,
  };
}
