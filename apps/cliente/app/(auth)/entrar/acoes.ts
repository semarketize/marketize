'use server';

import { redirect } from 'next/navigation';
import { entrarComCodigoDoPedido, pedirCodigoParaEntrar } from '../../_dados/entrar';
import { entrarEmDesenvolvimento } from '../../_dados/entrar-em-desenvolvimento';

export type EstadoDoPedido = { estado: 'parado' } | { estado: 'enviado'; telefone: string };

/**
 * **Devolve sempre a mesma coisa**, exista a conta ou não.
 *
 * Dizer "esse número não tem conta" transformaria a tela num conferidor de
 * quem é cliente da Marketize: qualquer um testaria uma lista de números e
 * descobriria quais são nossos. O limite por número mora no banco, e também
 * não aparece aqui — saber que o limite estourou já é informação.
 */
export async function pedirCodigo(
  _anterior: EstadoDoPedido,
  dados: FormData,
): Promise<EstadoDoPedido> {
  const telefone = String(dados.get('telefone') ?? '');
  // Segunda rede, pelo mesmo motivo da primeira: qualquer exceção que escape
  // daqui vira 500, e 500 acontecendo só para quem tem conta é a enumeração
  // que esta tela existe para impedir. O resultado é sempre o mesmo.
  try {
    await pedirCodigoParaEntrar(telefone);
  } catch (erro) {
    console.error('pedido de código falhou', erro);
  }
  return { estado: 'enviado', telefone };
}

export type EstadoDoCodigo = { erro?: string };

const MENSAGENS = {
  nao_confere: 'Esse código não confere ou já venceu. Confira no WhatsApp ou peça outro.',
  sem_pedido:
    'Não encontrei o seu pedido neste navegador. Peça o código de novo — se continuar, o navegador pode estar bloqueando cookies, e o link que o agente manda na conversa resolve.',
} as const;

/** Confere o código e entra. A falha diz só o que a pessoa pode fazer, nunca o porquê. */
export async function entrarComCodigo(
  _anterior: EstadoDoCodigo,
  dados: FormData,
): Promise<EstadoDoCodigo> {
  let resultado;
  try {
    resultado = await entrarComCodigoDoPedido(String(dados.get('codigo') ?? ''));
  } catch (erro) {
    console.error('entrada com código falhou', erro);
    return { erro: MENSAGENS.nao_confere };
  }
  if (!resultado.ok) return { erro: MENSAGENS[resultado.motivo] };
  redirect('/');
}

/**
 * Entra sem link — **só em desenvolvimento**.
 *
 * A verificação mora em `_dados/entrar-em-desenvolvimento`, e é repetida lá
 * dentro de propósito: esconder o botão na tela não fecha nada, porque uma
 * server action é um endpoint com nome próprio. Quem chamar isto num build de
 * produção recebe a exceção e nenhuma sessão.
 */
export async function entrarSemLink(): Promise<void> {
  await entrarEmDesenvolvimento();
  redirect('/');
}
