/**
 * Criativos de mentira, gerados em SVG.
 *
 * A alternativa seria comitar JPGs. Não vale: peso no repositório, licença de
 * imagem para resolver, e — o pior — telas que parecem prontas por causa de
 * fotografia que não é do produto. Um retângulo com o nome do criativo
 * escrito nele preenche a grade, prova o enquadramento e a proporção, e é
 * obviamente falso à primeira vista, que é exatamente o que um andaime deve
 * ser.
 *
 * Data URI e não arquivo: nada para servir, nada para configurar em
 * `next/image`, e some junto com o pacote quando o conteúdo real chegar.
 */

/**
 * Só a rampa azul da marca e um cinza de moldura.
 *
 * A primeira versão incluía `#15803D` e `#B45309`, que são os tokens de
 * *aprovado* e *pendente*. O efeito apareceu na primeira tela cheia: um
 * criativo verde ao lado de um selo verde faz o andaime parecer sinal de
 * estado. Placeholder não pode falar a língua semântica da interface.
 */
const FUNDOS = ['#2727FA', '#4C4CFB', '#0909AF', '#0909DF', '#3B3BF7', '#6B6BFC'] as const;

/** Determinístico: a mesma legenda produz sempre a mesma cor, entre recargas e entre telas. */
function corDe(semente: string): string {
  let soma = 0;
  for (let i = 0; i < semente.length; i += 1) soma += semente.charCodeAt(i);
  return FUNDOS[soma % FUNDOS.length] ?? FUNDOS[0];
}

function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Devolve um data URI de SVG com a legenda escrita.
 *
 * `largura`/`altura` só definem a proporção interna do desenho — quem manda no
 * tamanho na tela é a caixa da `Miniatura`.
 */
export function imagemFicticia(legenda: string, largura = 800, altura = 800): string {
  const fundo = corDe(legenda);
  const texto = escapar(legenda);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largura} ${altura}">
<rect width="${largura}" height="${altura}" fill="${fundo}"/>
<rect x="${largura * 0.06}" y="${altura * 0.06}" width="${largura * 0.88}" height="${altura * 0.88}" fill="none" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="2"/>
<text x="50%" y="50%" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="${Math.round(Math.min(largura, altura) * 0.075)}" font-weight="600" text-anchor="middle" dominant-baseline="middle">${texto}</text>
</svg>`;

  // `encodeURIComponent` e não base64: o SVG continua legível no inspetor, que
  // ajuda a lembrar que isto é andaime.
  return `data:image/svg+xml,${encodeURIComponent(svg.replace(/\n/g, ''))}`;
}
