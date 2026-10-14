import type { NextRequest, NextResponse } from 'next/server';
import { entrarComoRevisorMeta } from '../../../_dados/entrar-revisor-meta';
import { redirecionarPara } from '../../../_rotas/redirecionar';

/**
 * Onde o link do revisor da Meta aterrissa — B11, instruções do analista.
 *
 * Mesma forma de `/entrar/[codigo]`, e pela mesma razão: gravar a sessão
 * exige Route Handler, não página. A diferença é que esta porta não queima
 * nada e não tem prazo — ela existe só enquanto `REVISOR_TOKEN` e
 * `REVISOR_TELEFONE` estiverem definidos no ambiente.
 *
 * Nunca registrada em nenhum menu, botão ou link do produto: o único lugar
 * onde este endereço aparece é no campo de instruções que vai para a Meta.
 */
export async function GET(
  _requisicao: NextRequest,
  { params }: { params: Promise<{ token: string }> },
): Promise<NextResponse> {
  const { token } = await params;

  try {
    await entrarComoRevisorMeta(token);
    return redirecionarPara('/ativar/conectar');
  } catch {
    // Mesma resposta para token errado, porta desligada ou conta ausente —
    // não há por que um link malformado dizer mais do que isso a quem o lê.
    return redirecionarPara('/entrar?erro=inexistente');
  }
}
