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
