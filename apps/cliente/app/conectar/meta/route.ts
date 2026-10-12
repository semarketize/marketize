import { NextResponse, type NextRequest } from 'next/server';
import { iniciarConexao } from '../../_dados/meta';
import { redirecionarPara } from '../../_rotas/redirecionar';

/**
 * Abre a janela da Meta — route handler, porque grava o cookie do `state`
 * antes de redirecionar, e cookie só se grava em handler ou action.
 */
export async function GET(requisicao: NextRequest): Promise<NextResponse> {
  const inicio = await iniciarConexao(requisicao.nextUrl.origin);
  if (inicio.tipo === 'ir') return NextResponse.redirect(inicio.url);
  const destino = inicio.tipo === 'entrar' ? '/entrar' : '/ativar/conectar?resultado=indisponivel';
  return redirecionarPara(destino);
}
