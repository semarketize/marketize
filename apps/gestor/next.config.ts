import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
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
