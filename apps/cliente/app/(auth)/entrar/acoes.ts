'use server';

import { redirect } from 'next/navigation';
import { pedirLinkDeEntrada } from '../../_dados/entrar';
import { entrarEmDesenvolvimento } from '../../_dados/entrar-em-desenvolvimento';

export type EstadoDoPedido = { estado: 'parado' } | { estado: 'enviado' };

/**
 * **Devolve sempre a mesma coisa**, exista a conta ou não.
 *
 * Dizer "esse número não tem conta" transformaria a tela num conferidor de
 * quem é cliente da Marketize: qualquer um testaria uma lista de números e
 * descobriria quais são nossos. O limite por número mora em `_dados/entrar`,
 * e também não aparece aqui — saber que o limite estourou já é informação.
 */
export async function pedirLink(
  _anterior: EstadoDoPedido,
  dados: FormData,
): Promise<EstadoDoPedido> {
  // Segunda rede, pelo mesmo motivo da primeira: qualquer exceção que escape
  // daqui vira 500, e 500 acontecendo só para quem tem conta é a enumeração
  // que esta tela existe para impedir. O resultado é sempre o mesmo.
  try {
    await pedirLinkDeEntrada(String(dados.get('telefone') ?? ''));
  } catch (erro) {
    console.error('pedido de link falhou', erro);
  }
  return { estado: 'enviado' };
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
