import 'server-only';

import { criarGraph, decifrar, pausar, retomar } from '@marketize/ads';
import {
  anonimizarConta,
  campanhasParaOperador,
  cancelarProposta,
  conexaoMetaDaConta,
  conexaoNoPainel,
  confirmarPagamentoAMao,
  cobrancaAbertaDaConta,
  estadoDoCiclo,
  lancarCredito,
  propostaPendenteParaOperador,
  registrarEstadoDaCampanha,
  registrarEstorno,
  type CampanhaParaOperador,
  type ConexaoNoPainel,
} from '@marketize/db';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * O que o painel faz **dentro** de uma conta: parar campanha, mexer em
 * dinheiro, olhar a conexão, anonimizar.
 *
 * As regras moram em `@marketize/db`, cobertas contra Postgres real. Aqui fica
 * o que é da borda: a sessão, a chave dos tokens, e a ordem entre a Meta e o
 * banco.
 */

function graph() {
  return criarGraph({ versao: process.env['META_VERSAO'] ?? 'v23.0' });
}

function chaveDosTokens(): string | undefined {
  const chave = process.env['CHAVE_DOS_TOKENS_META']?.trim();
  return chave === undefined || chave === '' ? undefined : chave;
}

export type PainelDaConta = {
  campanhas: CampanhaParaOperador[];
  conexao: ConexaoNoPainel | undefined;
  propostaPendente: { id: string; resumo: string; expiraEm: Date } | undefined;
  cobrancaAberta: { id: string; valorEmCentavos: number } | undefined;
  ciclo: { acumuladoEmCentavos: number; saldoEmCentavos: number } | undefined;
};

export async function painelDaConta(accountId: string): Promise<PainelDaConta | undefined> {
  if ((await operadorDaSessao()) === undefined) return undefined;

  const [campanhas, conexao, proposta, cobranca, ciclo] = await Promise.all([
    campanhasParaOperador(banco(), accountId),
    conexaoNoPainel(banco(), accountId),
    propostaPendenteParaOperador(banco(), accountId),
    cobrancaAbertaDaConta(banco(), accountId),
    estadoDoCiclo(banco(), accountId, new Date()).catch(() => undefined),
  ]);

  return {
    campanhas,
    conexao,
    propostaPendente: proposta,
    cobrancaAberta:
      cobranca === undefined ? undefined : { id: cobranca.id, valorEmCentavos: cobranca.valor },
    ciclo:
      ciclo === undefined
        ? undefined
        : {
            acumuladoEmCentavos: ciclo.acumuladoTaxavel,
            saldoEmCentavos: ciclo.saldoDisponivel,
          },
  };
}

export type ResultadoNaMeta =
  | { tipo: 'feito' }
  /** A conta não conectou, ou a chave dos tokens não está no ambiente. */
  | { tipo: 'sem_conexao' }
  /** A Meta recusou. O estado no banco **não** muda. */
  | { tipo: 'meta_recusou'; porque: string }
  | { tipo: 'nao_achei' }
  | { tipo: 'sem_sessao' };

/**
 * Para ou religa uma campanha — **na Meta primeiro, no banco depois**.
 *
 * A ordem é a parte que importa. Gravar `pausada` antes de a Meta aceitar faria
 * o painel dizer que a campanha parou enquanto ela continua gastando, que é a
 * única coisa pior que não conseguir pausar. Se a Meta recusa, nada muda aqui
 * e o operador vê o motivo.
 */
export async function alternarCampanha({
  accountId,
  campanhaId,
  pausar: querPausar,
  motivo,
}: {
  accountId: string;
  campanhaId: string;
  pausar: boolean;
  motivo: string;
}): Promise<ResultadoNaMeta> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };

  const chave = chaveDosTokens();
  const conexao = await conexaoMetaDaConta(banco(), accountId);
  if (chave === undefined || conexao === undefined) return { tipo: 'sem_conexao' };

  const [campanha] = (await campanhasParaOperador(banco(), accountId)).filter(
    (c) => c.id === campanhaId,
  );
  if (campanha === undefined || campanha.idNaMeta === undefined) return { tipo: 'nao_achei' };

  try {
    const token = decifrar(conexao.tokenCifrado, chave);
    if (querPausar) await pausar(graph(), token, campanha.idNaMeta);
    else await retomar(graph(), token, campanha.idNaMeta);
  } catch (erro) {
    return {
      tipo: 'meta_recusou',
      porque: erro instanceof Error ? erro.message : 'a Meta recusou a mudança',
    };
  }

  await registrarEstadoDaCampanha(banco(), operador, {
    campanhaId,
    accountId,
    estado: querPausar ? 'pausada' : 'no_ar',
    motivo,
  });
  return { tipo: 'feito' };
}

export async function cancelarPropostaDaConta({
  accountId,
  motivo,
}: {
  accountId: string;
  motivo: string;
}): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  return cancelarProposta(banco(), operador, { accountId, motivo });
}

export async function creditar({
  accountId,
  valorEmCentavos,
  motivo,
}: {
  accountId: string;
  valorEmCentavos: number;
  motivo: string;
}): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  return lancarCredito(banco(), operador, { accountId, valorEmCentavos, motivo });
}

export async function confirmarAMao({
  accountId,
  cobrancaId,
  motivo,
}: {
  accountId: string;
  cobrancaId: string;
  motivo: string;
}): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  return confirmarPagamentoAMao(banco(), operador, { cobrancaId, accountId, motivo });
}

export async function estornar({
  accountId,
  cobrancaId,
  motivo,
}: {
  accountId: string;
  cobrancaId: string;
  motivo: string;
}): Promise<boolean> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return false;
  return registrarEstorno(banco(), operador, { cobrancaId, accountId, motivo });
}

export async function anonimizar({
  accountId,
  motivo,
}: {
  accountId: string;
  motivo: string;
}): Promise<{ usuarios: number; falas: number } | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return undefined;
  return anonimizarConta(banco(), operador, { accountId, motivo });
}
