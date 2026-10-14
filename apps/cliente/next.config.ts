import { join } from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,

  /**
   * O build de produção escreve em `.next-build`, não em `.next`.
   *
   * **Isto conserta um pé no rastelo que eu pisei três vezes.** `next dev` e
   * `next build` usam o mesmo diretório por padrão, então rodar os gates com o
   * servidor de desenvolvimento no ar sobrescreve o que ele está servindo. O
   * sintoma não parece build: a página volta sem CSS nenhum, ou com
   * `Cannot find module './6667.js'` — e quem está olhando a tela acha que
   * quebrou o produto.
   *
   * Separar os dois diretórios resolve pela construção, e não por alguém
   * lembrar de não rodar os dois juntos. `.next-build` entra no `.gitignore`
   * ao lado de `.next`.
   */
  distDir: process.env.NODE_ENV === 'production' ? '.next-build' : '.next',

  /**
   * Um servidor que se basta, para hospedar fora da Vercel.
   *
   * A Hostinger roda o app como um processo Node comum, e `next start` dentro
   * de um monorepo pnpm depende do `node_modules` inteiro e dos links entre
   * pacotes do workspace estarem montados do jeito que o pnpm monta. O modo
   * `standalone` copia só o que o servidor de fato usa para dentro de
   * `.next-build/standalone`, com um `server.js` na frente.
   *
   * A raiz do rastreamento é a do monorepo, e não a do app: sem isso o Next
   * não segue os imports para `packages/*` e o servidor sobe sem o banco, a
   * autenticação e o design system. O que ele **não** copia — `static` e
   * `public` — vem de `scripts/preparar-standalone.mjs`, depois do build.
   */
  output: 'standalone',
  outputFileTracingRoot: join(__dirname, '../..'),
  // O design system é código-fonte TypeScript no monorepo, não um pacote
  // publicado — o Next precisa compilá-lo junto.
  transpilePackages: ['@marketize/ui', '@marketize/fixtures'],
  // typedRoutes fica desligado enquanto a Moldura receber `href` como string
  // — ela injeta o Link do Next em vez de importá-lo, para o design system
  // não conhecer o framework. Religar exige tipar a injeção.
  typedRoutes: false,

  /**
   * O que o servidor diz ao navegador sobre como tratar estas páginas.
   *
   * **Não havia nenhum destes cabeçalhos, e nenhuma varredura cobra isso.** A
   * da hospedagem olha versão de pacote; cabeçalho de resposta não entra na
   * lista dela. Os quatro valem para toda rota.
   *
   * `Strict-Transport-Security` vai sem `includeSubDomains` e sem `preload` de
   * propósito: o domínio tem irmãos fora deste app, e `preload` é entrada em
   * lista embutida no navegador — não se desfaz com um deploy.
   *
   * `Referrer-Policy: no-referrer` repete o valor que `redirecionarPara` já
   * aplica nas rotas que levam credencial na própria URL. Escolher aqui um
   * valor mais frouxo para o resto deixaria a precedência entre config e rota
   * decidir se aquelas duas continuam protegidas; repetir o mesmo valor tira a
   * pergunta do caminho.
   *
   * **CSP não entra aqui.** O App Router injeta script inline, então
   * `script-src` restritivo exige nonce por requisição — e nonce exige
   * middleware, que este app não tem. Meio CSP custa o mesmo e protege menos
   * do que parece.
   */
  poweredByHeader: false,

  async headers() {
    return [
      {
        source: '/:caminho*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
    ];
  },

  // O indicador de dev do Next já trocou de canto duas vezes, e o registro
  // importa para não trocar uma terceira sem motivo. Ele nasce embaixo à
  // esquerda, onde moram o card de usuário do cliente e o KillSwitch do
  // gestor; foi para a direita por isso, e ali passou a cobrir o botão de
  // ajuda flutuante (21/09/2026) — que é interface de produção e ganha o
  // canto. Em cima à direita ficaria sobre a ação primária de todo
  // `CabecalhoDePagina`. Sobra em cima à esquerda, onde o que ele encobre é o
  // logotipo — cujo destino, `/`, o item "Início" do menu já oferece.
  //
  // Só existe em desenvolvimento; some no build de produção.
  devIndicators: { position: 'top-left' },
};

export default config;
