/**
 * Para o alerta de site fora do ar (L16): responde "ok" se o processo está de
 * pé. Não toca no banco nem devolve dado nenhum — quem vigia só precisa saber
 * que a porta abre, e uma rota de saúde que consulta o banco cai junto com
 * ele e esconde qual dos dois caiu.
 */
export const dynamic = 'force-dynamic';

export function GET() {
  return new Response('ok', { status: 200, headers: { 'cache-control': 'no-store' } });
}
