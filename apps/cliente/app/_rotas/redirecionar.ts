import { NextResponse } from 'next/server';

/**
 * Redireciona para um caminho do próprio portal, **sem domínio**.
 *
 * O `Location` vai relativo (`/entrar`), e quem completa o endereço é o
 * navegador, com o domínio que ele mesmo está usando: `localhost` em
 * desenvolvimento, `app.semarketize.com` em produção.
 *
 * **Por que não `new URL(destino, requisicao.url)`.** Era o que as rotas
 * faziam, com a intenção certa — não depender de variável de ambiente para o
 * redirecionamento continuar em `localhost` na máquina de quem desenvolve. Mas
 * o servidor autossuficiente roda atrás do proxy da Hostinger, e a requisição
 * chega a ele como `0.0.0.0:3000`. O link de entrada que o agente manda e a
 * volta do login da Meta mandavam a pessoa para `https://0.0.0.0:3000/...`,
 * uma página que não abre. Na máquina local os dois endereços coincidem, e por
 * isso o defeito só apareceu em produção.
 *
 * É o mesmo que o `redirect()` das páginas já fazia: elas respondem
 * `location: /entrar`, e sempre funcionaram.
 *
 * `NextResponse.redirect` recusa endereço relativo, por isso a resposta é
 * montada à mão — com `NextResponse`, para o Next continuar aplicando os
 * cookies gravados pela rota (a sessão, o `state` da Meta).
 *
 * **Os dois cabeçalhos a mais não são sobre o destino — são sobre a URL de
 * onde se saiu.** Toda rota que chama isto chegou aqui por um link de uso
 * único (`/entrar/[codigo]`, `/entrar/revisor-meta/[token]`): a própria URL
 * da requisição carrega a credencial. Sem `Referrer-Policy`, se a página de
 * destino carregasse qualquer recurso de outro domínio, o navegador mandaria
 * essa URL completa no cabeçalho `Referer` dele. Sem `Cache-Control`, um
 * proxy no caminho — a Hostinger serve atrás de CDN — poderia guardar a
 * resposta e servi-la de novo para outra requisição no mesmo caminho.
 */
export function redirecionarPara(caminho: string): NextResponse {
  return new NextResponse(null, {
    status: 307,
    headers: {
      Location: caminhoInterno(caminho),
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * Só caminho do próprio portal passa.
 *
 * `//outro-site.com` é endereço completo para o navegador — sem domínio na
 * frente, ele herda só o protocolo e sai do portal. Os destinos de hoje já vêm
 * de lista fechada (`destinoDoLink`), mas a garantia mora aqui também: uma rota
 * nova que repasse texto da URL não vira redirecionamento para qualquer lugar.
 */
function caminhoInterno(caminho: string): string {
  return caminho.startsWith('/') && !caminho.startsWith('//') && !caminho.startsWith('/\\')
    ? caminho
    : '/';
}
