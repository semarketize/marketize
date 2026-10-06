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
  // O design system é código-fonte TypeScript no monorepo, não um pacote
  // publicado — o Next precisa compilá-lo junto.
  transpilePackages: ['@marketize/ui', '@marketize/fixtures'],
  // typedRoutes fica desligado enquanto a Moldura receber `href` como string
  // — ela injeta o Link do Next em vez de importá-lo, para o design system
  // não conhecer o framework. Religar exige tipar a injeção.
  typedRoutes: false,

  // O indicador de dev do Next nasce no canto inferior esquerdo, que é onde
  // o card de usuário do cliente e o KillSwitch do gestor moram — os dois
  // elementos de moldura que precisam estar sempre legíveis. Movido para o
  // canto oposto. Só existe em desenvolvimento; some no build de produção.
  devIndicators: { position: 'bottom-right' },
};

export default config;
