'use server';

import { pedirAjuda, type Pedido, type ResultadoDoPedido } from '../../_dados/suporte';

/**
 * O pedido de ajuda, do modal para a fila do operador.
 *
 * Fina de propósito: a regra mora em `_dados/suporte.ts`, que é `server-only`
 * e é o único caminho do app cliente ao banco. A conta **não** vem por
 * parâmetro — ela sai da sessão, do outro lado. Aceitar `accountId` daqui
 * seria aceitar a conta de quem mandou o formulário.
 */
export async function enviarPedidoDeAjuda(pedido: Pedido): Promise<ResultadoDoPedido> {
  return pedirAjuda(pedido);
}
