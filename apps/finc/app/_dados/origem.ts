import 'server-only';

import { headers } from 'next/headers';
import { campanhaDoHost } from '@marketize/core/lead';

/**
 * De qual campanha o lead veio — tirado do subdomínio do pedido.
 *
 * A regra mora em `@marketize/core/lead`, com teste próprio, porque o `Host`
 * é entrada do cliente: o que decide o que vira rótulo é lógica a conferir,
 * não uma linha solta num módulo de app sem suíte.
 */
export async function origemDoPedido(): Promise<string> {
  const padrao = process.env['ORIGEM_PADRAO'] ?? 'desconhecida';
  return campanhaDoHost((await headers()).get('host'), padrao);
}
