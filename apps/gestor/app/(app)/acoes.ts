'use server';

import { revalidatePath } from 'next/cache';
import { avaliar } from '@marketize/core/autonomia';
import { fechar, operadorDaSessao } from '../_dados/excecoes';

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
