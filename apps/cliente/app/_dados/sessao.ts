import 'server-only';

import { cookies } from 'next/headers';
import { usuarioBloqueado } from '@marketize/db';
import { banco } from './banco';
import {
  NOME_DO_COOKIE,
  VALIDADE_PADRAO_EM_DIAS,
  criarPortDeSessao,
  opcoesDoCookie,
  type Sessao,
} from '@marketize/auth';

/**
 * A sessão do app, do lado do servidor.
 *
 * **Ler não renova.** O Next só permite gravar cookie em Server Action ou
 * Route Handler, e a leitura acontece no layout, que é componente de servidor
 * — tentar renovar ali estoura. A renovação deslizante existe no port
 * (`valeRenovar`) e entra quando houver um handler por onde a pessoa passe com
 * frequência. Até lá a sessão vale 30 dias cravados, e quem perder recebe link
 * novo do agente, que é o caminho normal deste produto.
 *
 * Nenhuma tela monta claims por conta própria: o que sai daqui é o que
 * `comContexto()` recebe, e é dali que a RLS lê o `account_id`. Um caminho que
 * montasse o contexto a partir de um parâmetro de URL ou de um campo do
 * formulário seria a porta que todo o isolamento existe para não ter.
 */

function port() {
  const segredo = process.env['SEGREDO_DA_SESSAO'] ?? '';
  return criarPortDeSessao({ segredo });
}

export type LeituraDaSessao =
  /** Entrou e a sessão vale. */
  | { estado: 'valida'; sessao: Sessao }
  /** Tinha sessão e ela não vale mais — vencida, ou selo que não confere. */
  | { estado: 'expirada' }
  /** Nunca entrou neste navegador. */
  | { estado: 'ausente' };

/**
 * Os três estados, e a distinção não é preciosismo.
 *
 * Quem nunca entrou precisa saber **como** entrar; quem estava usando e caiu
 * precisa saber **o que aconteceu** e voltar para onde estava. Mandar os dois
 * para a mesma tela faz o segundo achar que perdeu o que estava fazendo.
 */
export async function lerSessao(): Promise<LeituraDaSessao> {
  const selo = (await cookies()).get(NOME_DO_COOKIE)?.value;
  if (selo === undefined) return { estado: 'ausente' };

  const lida = port().abrir(selo);
  return lida === undefined ? { estado: 'expirada' } : { estado: 'valida', sessao: lida.sessao };
}

export async function abrirSessao(): Promise<Sessao | undefined> {
  const lida = await lerSessao();
  return lida.estado === 'valida' ? lida.sessao : undefined;
}

export async function gravarSessao(sessao: Sessao): Promise<void> {
  const selo = port().selar(sessao);

  (await cookies()).set(
    NOME_DO_COOKIE,
    selo,
    opcoesDoCookie({
      producao: process.env.NODE_ENV === 'production',
      validadeEmDias: VALIDADE_PADRAO_EM_DIAS,
    }),
  );
}

export async function encerrarSessao(): Promise<void> {
  (await cookies()).delete(NOME_DO_COOKIE);
}

/**
 * O selo prova **quem** é a pessoa, não que ela ainda pode entrar.
 *
 * Quem entrou ontem e foi bloqueado hoje continua com um cookie perfeitamente
 * válido: a assinatura confere, a validade não venceu, e o `account_id` é o
 * certo. Nada no selo sabe do bloqueio — ele foi emitido antes.
 *
 * Por isso o portão do layout pergunta ao banco, e não ao cookie. É uma
 * consulta por sessão de navegação, não por tela: o layout do grupo `(app)`
 * não remonta ao trocar de rota.
 */
export async function sessaoBloqueada(userId: string): Promise<boolean> {
  return usuarioBloqueado(banco(), userId);
}
