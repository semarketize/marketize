import 'server-only';

import { cache } from 'react';
import { cookies } from 'next/headers';
import { usuarioBloqueado } from '@marketize/db';
import { banco } from './banco';
import {
  NOME_DO_COOKIE_DO_GESTOR,
  criarPortDeSessao,
  opcoesDoCookie,
  type PapelDeSessao,
  type Sessao,
} from '@marketize/auth';

/**
 * A sessão do painel de operação — T0.13.
 *
 * Espelha a do cliente na forma e difere em três pontos, cada um por uma razão
 * que vale escrever:
 *
 *   1. **Cookie próprio.** `marketize_gestor`, não `marketize_sessao`. Em
 *      produção os subdomínios já separariam, mas cookie ignora porta e em
 *      desenvolvimento os dois apps são `localhost`.
 *   2. **Segredo próprio.** `SEGREDO_DA_SESSAO_GESTOR`. Com um segredo só, o
 *      selo de um cliente é um selo legítimo aqui — copiar o valor de um
 *      cookie para o outro passaria pela assinatura.
 *   3. **Validade de um dia**, não de trinta. Os trinta do cliente existem
 *      porque ele abre o portal uma vez por mês, quando o agente manda link.
 *      O operador entra todo dia, e esta superfície lê **todas** as contas:
 *      aqui o que custa pouco é pedir a senha de manhã.
 *
 * A quarta camada é o papel, e ela é o `if` — que continua existindo, só não
 * sozinho.
 */

/** Um dia. Ver o item 3 acima. */
export const VALIDADE_DO_GESTOR_EM_DIAS = 1;

export class SegredoDoGestorAusente extends Error {
  override readonly name = 'SegredoDoGestorAusente';
  constructor() {
    super('SEGREDO_DA_SESSAO_GESTOR não está definida. Ver .env.example.');
  }
}

function port() {
  const segredo = process.env['SEGREDO_DA_SESSAO_GESTOR'] ?? '';
  if (segredo.trim() === '') throw new SegredoDoGestorAusente();
  return criarPortDeSessao({ segredo, validadeEmDias: VALIDADE_DO_GESTOR_EM_DIAS });
}

/** Operador e admin entram aqui. Cliente, nunca — é a fronteira do ADR-0002. */
const PAPEIS_DESTA_SUPERFICIE: readonly PapelDeSessao[] = ['operador', 'admin'];

export type LeituraDaSessao =
  | { estado: 'valida'; sessao: Sessao }
  /** Tinha cookie e ele não serve: vencido, assinatura errada, ou papel de outra superfície. */
  | { estado: 'expirada' }
  | { estado: 'ausente' };

export async function lerSessao(): Promise<LeituraDaSessao> {
  const selo = (await cookies()).get(NOME_DO_COOKIE_DO_GESTOR)?.value;
  if (selo === undefined) return { estado: 'ausente' };

  const lida = port().abrir(selo);
  if (lida === undefined) return { estado: 'expirada' };

  // Selo de cliente aqui é `expirada`, e não um erro próprio: dizer "esta é a
  // superfície errada" confirmaria para quem testa que o selo era válido em
  // algum lugar. A tela de entrada não ensina onde.
  if (!PAPEIS_DESTA_SUPERFICIE.includes(lida.sessao.papel)) return { estado: 'expirada' };

  return { estado: 'valida', sessao: lida.sessao };
}

export async function abrirSessao(): Promise<Sessao | undefined> {
  const lida = await lerSessao();
  return lida.estado === 'valida' ? lida.sessao : undefined;
}

/**
 * Grava a sessão do operador.
 *
 * `accountId` vai vazio de propósito: operador não pertence a conta nenhuma — o
 * `ContextoDeRequisicao` de `operador` nem aceita o campo, e o acesso
 * transversal dele vem de política nomeada, nunca de um id no selo. Um
 * `accountId` preenchido aqui seria um operador se passando por cliente de
 * alguma conta.
 */
export async function gravarSessao(sessao: {
  userId: string;
  papel: 'operador' | 'admin';
}): Promise<void> {
  const selo = port().selar({ userId: sessao.userId, accountId: '', papel: sessao.papel });

  (await cookies()).set(
    NOME_DO_COOKIE_DO_GESTOR,
    selo,
    opcoesDoCookie({
      producao: process.env.NODE_ENV === 'production',
      validadeEmDias: VALIDADE_DO_GESTOR_EM_DIAS,
    }),
  );
}

export async function encerrarSessao(): Promise<void> {
  (await cookies()).delete(NOME_DO_COOKIE_DO_GESTOR);
}

/**
 * O selo prova **quem** é a pessoa, não que ela ainda pode entrar.
 *
 * Quem entrou hoje de manhã e foi desligado à tarde continua com um cookie
 * perfeitamente válido: a assinatura confere e a validade não venceu. Nada no
 * selo sabe do bloqueio — ele foi emitido antes. Vale mais nesta superfície
 * que no portal: um operador desligado enxerga **todas** as contas até o selo
 * vencer.
 *
 * **Conferir isto no layout não bastava, e a diferença é de segurança.** O
 * layout roda quando uma página é desenhada; **server action não passa por
 * ele**. Entre ser bloqueado e o selo vencer — um dia —, um operador desligado
 * podia chamar qualquer ação do painel direto, inclusive as de dinheiro e a de
 * anonimizar conta. O portão real mora em `operadorDaSessao`, por onde toda
 * ação e toda leitura passam; isto aqui continua existindo para o layout
 * mandar quem foi desligado de volta para `/entrar` em vez de mostrar uma tela
 * vazia.
 *
 * `cache()` do React para o layout e a página dividirem uma consulta só por
 * requisição, em vez de uma por chamador.
 */
export const sessaoBloqueada = cache(async (userId: string): Promise<boolean> => {
  return usuarioBloqueado(banco(), userId);
});
