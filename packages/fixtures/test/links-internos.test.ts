import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Todo link interno escrito à mão nas telas precisa apontar para uma rota que
 * existe.
 *
 * É o mesmo problema de `links-de-aula.test.ts`, um nível acima: `href` é
 * string dentro de JSX, nada no TypeScript o liga à árvore de rotas, e ele
 * quebra em silêncio quando uma pasta é renomeada. Lá o alvo era o catálogo de
 * cursos; aqui é o próprio App Router.
 *
 * **Por que isto passou a valer a pena agora.** O ADR-0012 criou
 * `/configuracoes/negocio/criativos/instagram` para que o agente consiga
 * mandar "seus posts estão aqui: <link>" pelo WhatsApp. Um link desses não
 * quebra na nossa frente: quebra na mão de quem recebeu a mensagem, horas
 * depois, e volta como "o link que vocês mandaram não abre".
 *
 * O que o teste **não** cobre, e é deliberado: link montado por concatenação
 * (`/anuncios/${id}`) não é texto literal e não aparece aqui. Rota dinâmica,
 * por isso, casa por segmento — `[id]` aceita qualquer coisa.
 */
const RAIZ = resolve(process.cwd(), '../..');

const APPS = [
  { nome: 'cliente', raiz: resolve(RAIZ, 'apps/cliente/app') },
  { nome: 'gestor', raiz: resolve(RAIZ, 'apps/gestor/app') },
];

/**
 * Os caminhos que o App Router serve.
 *
 * `page.tsx` **e** `route.ts`: um route handler é rota igual, e esquecê-lo faz
 * o teste acusar como quebrado um link que funciona. Aconteceu quando
 * `/entrar/[codigo]` deixou de ser página e virou handler — consumir um link
 * mágico é escrever a sessão e redirecionar, sem HTML no caminho.
 */
function rotasDe(raizDoApp: string): string[] {
  return [...arquivosDe(raizDoApp)]
    .filter((arquivo) => arquivo.endsWith('/page.tsx') || arquivo.endsWith('/route.ts'))
    .map((arquivo) => {
      const pasta = relative(raizDoApp, arquivo).replace(/\/(page\.tsx|route\.ts)$/, '');
      const segmentos = pasta
        .split('/')
        // Grupo de rota — `(app)`, `(auth)` — não aparece na URL.
        .filter((segmento) => segmento !== '' && !segmento.startsWith('('));
      return `/${segmentos.join('/')}`;
    });
}

function casa(rota: string, link: string): boolean {
  const esperados = rota.split('/').filter(Boolean);
  const recebidos = link.split('/').filter(Boolean);
  if (esperados.length !== recebidos.length) return false;
  return esperados.every((segmento, i) => segmento.startsWith('[') || segmento === recebidos[i]);
}

describe.each(APPS)('links internos do app $nome', ({ raiz }) => {
  const rotas = rotasDe(raiz);

  const links = [...arquivosDe(raiz)]
    .filter((arquivo) => arquivo.endsWith('.tsx'))
    .flatMap((arquivo) => {
      const fonte = readFileSync(arquivo, 'utf8');
      return (
        [...fonte.matchAll(/href=["'](\/[a-z0-9\-/]*)["']/g)]
          .map((achado) => ({ onde: relative(RAIZ, arquivo), href: achado[1] ?? '' }))
          // Âncora na própria página e a raiz não são rotas a conferir.
          .filter(({ href }) => href !== '' && href !== '#')
      );
    });

  it('existem rotas e links para conferir — senão este teste não prova nada', () => {
    expect(rotas.length).toBeGreaterThan(0);
    expect(links.length).toBeGreaterThan(0);
  });

  it.each(links.map((l) => [`${l.onde} → ${l.href}`, l] as const))(
    '%s aponta para uma rota que existe',
    (_, { href }) => {
      expect(rotas.some((rota) => casa(rota, href))).toBe(true);
    },
  );
});

function* arquivosDe(pasta: string): Generator<string> {
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) {
      yield* arquivosDe(caminho);
    } else {
      yield caminho;
    }
  }
}
