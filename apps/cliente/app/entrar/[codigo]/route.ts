import type { NextRequest, NextResponse } from 'next/server';
import { destinoDoLink } from '@marketize/core/conversa';
import { entrarComCodigo } from '../../_dados/entrar';
import { redirecionarPara } from '../../_rotas/redirecionar';

/**
 * Onde o link de entrada aterrissa — e é **route handler**, não página.
 *
 * O Next só deixa gravar cookie em Server Action ou Route Handler; um
 * componente de servidor que tentasse estourava com "Cookies can only be
 * modified in a Server Action or Route Handler". Como consumir um link mágico
 * é exatamente escrever a sessão e redirecionar, não há HTML a desenhar no
 * caminho feliz — a página era o lugar errado desde o começo.
 *
 * Queima o código antes de criar a sessão, e a queima é atômica lá embaixo: é
 * o que impede o caso real de a pessoa tocar no link, a tela demorar, e ela
 * tocar de novo.
 */
export async function GET(
  _requisicao: NextRequest,
  { params }: { params: Promise<{ codigo: string }> },
): Promise<NextResponse> {
  const { codigo } = await params;
  const resultado = await entrarComCodigo(codigo);

  // O redirecionamento vai sem domínio (`redirecionarPara`): quem completa o
  // endereço é o navegador, com o domínio que ele está usando. Montar a partir
  // da requisição mandava a pessoa para `0.0.0.0:3000` atrás do proxy da
  // Hostinger; montar a partir de variável de ambiente tiraria de `localhost`
  // quem está desenvolvendo.
  //
  // O destino vem do link que o agente mandou (RF-64: o link aponta para o
  // passo exato), e passa por uma lista fechada — quem tem o link pode trocar o
  // `?para=`, e sem a lista ele viraria redirecionamento para qualquer lugar.
  const destino = resultado.ok
    ? destinoDoLink(_requisicao.nextUrl.searchParams.get('para'))
    : `/entrar?erro=${resultado.motivo}`;

  return redirecionarPara(destino);
}
