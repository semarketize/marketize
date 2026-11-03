'use server';

import { revalidatePath } from 'next/cache';
import { avaliar } from '@marketize/core/autonomia';
import { alternarInterruptor } from '../_dados/controles';
import { fechar, operadorDaSessao } from '../_dados/excecoes';
import { bloquearPelaFila } from '../_dados/suporte';

export type ResultadoDoFechamento =
  | { tipo: 'fechada' }
  /** Outro operador fechou primeiro. A tela diz isso em vez de fingir sucesso. */
  | { tipo: 'ja_fechada' }
  | { tipo: 'recusada'; porque: string }
  | { tipo: 'sem_sessao' };

/**
 * Fecha uma exceção com devolutiva.
 *
 * **O motor decide antes do banco**, e as duas camadas são de propósito: o
 * motor diz se este operador pode (motivo escrito, papel suficiente), e o
 * `check` da migration recusa `resolvida` sem devolutiva mesmo que alguém
 * escreva o `update` à mão. Validação de tela seria a terceira, e é a única
 * que um `curl` atravessa.
 *
 * A devolutiva é o motivo: RF-15 exige texto obrigatório, e o motor exige
 * motivo para toda ação de operador — é a mesma frase servindo às duas regras,
 * e não duas caixas de texto pedindo quase a mesma coisa.
 */
export async function fecharExcecaoDaFila({
  excecaoId,
  como,
  devolutiva,
}: {
  excecaoId: string;
  como: 'resolvida' | 'dispensada';
  devolutiva: string;
}): Promise<ResultadoDoFechamento> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };

  const decisao = avaliar({
    acao: 'resolver_excecao',
    origem: 'operador',
    papel: operador.papel,
    motivo: devolutiva,
    // Resolver exceção não toca a Meta nem dinheiro, então o interruptor não a
    // segura — conta com a escrita pausada é justamente a que mais precisa de
    // alguém respondendo. Os controles vão em falso para o motor não ter de
    // adivinhar, e a regra de `resolver_excecao` já os ignora.
    controles: { escritaPausadaNaConta: false, escritaPausadaNaPlataforma: false },
  });
  if (!decisao.pode) return { tipo: 'recusada', porque: decisao.explicacao };

  const fechou = await fechar({ excecaoId, como, devolutiva });
  if (!fechou) return { tipo: 'ja_fechada' };

  revalidatePath('/');
  return { tipo: 'fechada' };
}

export type ResultadoDoBloqueio =
  | { tipo: 'bloqueado'; naMeta: boolean }
  | { tipo: 'ja_fechada' }
  | { tipo: 'recusada'; porque: string }
  | { tipo: 'sem_sessao' };

/**
 * Bloqueia o número de um suspeito de robô e fecha a exceção.
 *
 * O motivo é a devolutiva, como em `fecharExcecaoDaFila`: a mesma frase que
 * explica a decisão para a auditoria explica para o próximo operador por que o
 * número sumiu. Qual número, quem decide é a exceção no banco — nunca o pedido.
 */
export async function bloquearNumeroDaFila({
  excecaoId,
  motivo,
}: {
  excecaoId: string;
  motivo: string;
}): Promise<ResultadoDoBloqueio> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };

  const decisao = avaliar({
    acao: 'bloquear_numero',
    origem: 'operador',
    papel: operador.papel,
    motivo,
    // Bloquear é parar de gastar com mensagem, não gastar: o interruptor não
    // segura, como não segura pausar.
    controles: { escritaPausadaNaConta: false, escritaPausadaNaPlataforma: false },
  });
  if (!decisao.pode) return { tipo: 'recusada', porque: decisao.explicacao };

  const resultado = await bloquearPelaFila({ excecaoId, motivo });
  if (resultado.tipo === 'bloqueado') revalidatePath('/');
  return resultado;
}

export type ResultadoDoInterruptor =
  | { tipo: 'alternado'; pausada: boolean }
  | { tipo: 'recusada'; porque: string }
  | { tipo: 'sem_sessao' };

/**
 * Para ou religa a escrita em Ads de **todas** as contas.
 *
 * **Pausar é de qualquer operador; religar pede `admin`.** A assimetria é o
 * ponto: quem está com o celular na mão numa emergência precisa conseguir
 * parar, e quem religa a escrita de toda a plataforma está decidindo que a
 * emergência acabou. Errar para o lado de parar é de graça.
 */
export async function alternarEscritaGlobal({
  pausada,
  motivo,
}: {
  pausada: boolean;
  motivo: string;
}): Promise<ResultadoDoInterruptor> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'sem_sessao' };

  const decisao = avaliar({
    acao: pausada ? 'pausar_escrita_global' : 'retomar_escrita_global',
    origem: 'operador',
    papel: operador.papel,
    motivo,
    // O interruptor não se segura a si mesmo: ler o estado atual aqui só para
    // decidir se pode mexer nele seria o laço que impede soltá-lo depois de
    // travado.
    controles: { escritaPausadaNaConta: false, escritaPausadaNaPlataforma: false },
  });
  if (!decisao.pode) return { tipo: 'recusada', porque: decisao.explicacao };

  if (!(await alternarInterruptor({ pausada, motivo }))) return { tipo: 'sem_sessao' };

  // A moldura inteira mostra o estado, então revalida a raiz do grupo.
  revalidatePath('/', 'layout');
  return { tipo: 'alternado', pausada };
}
