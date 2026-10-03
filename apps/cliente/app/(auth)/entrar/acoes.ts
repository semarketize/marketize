'use server';

import { pedirLinkDeEntrada } from '../../_dados/entrar';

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
