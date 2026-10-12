import { NextResponse, type NextRequest } from 'next/server';
import { concluirConexao } from '../../../_dados/meta';

/**
 * Onde a Meta devolve a pessoa depois do login (guia, Parte 2.2). O endereço
 * precisa estar cadastrado no app de login exatamente assim.
 *
 * Não desenha nada: troca o código, guarda, e manda para a tela de conexão
 * com o desfecho — que diz o que aconteceu e qual é o próximo passo.
 */
export async function GET(requisicao: NextRequest): Promise<NextResponse> {
  const desfecho = await concluirConexao(
    requisicao.nextUrl.origin,
    requisicao.nextUrl.searchParams,
  );
  const destino = desfecho === 'entrar' ? '/entrar' : `/ativar/conectar?resultado=${desfecho}`;
  return NextResponse.redirect(new URL(destino, requisicao.url));
}
