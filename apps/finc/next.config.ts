import { join } from 'node:path';
import type { NextConfig } from 'next';

/**
 * A página de pré-cadastro da FINC — `finc.semarketize.com`.
 *
 * **App separado de propósito, e o isolamento é o motivo.** O portal e o
 * painel cair não derruba a captação da feira, e a captação cair não derruba
 * ninguém logado. Mais importante: o pacote que o navegador baixa aqui não
 * contém sessão, conta nem consulta administrativa — contém um formulário.
 *
 * O mesmo princípio aparece nas dependências: este app **não depende de
 * `@marketize/db`**. Ele não alcança o banco porque o código para alcançá-lo
 * não está aqui. Quando o destino do lead for decidido, essa dependência entra
 * junto do papel estreito que ela exige — não antes.
 */
const config: NextConfig = {
  reactStrictMode: true,

  // O build de produção escreve em `.next-build`, e não em `.next`, para não
  // sobrescrever o que o servidor de desenvolvimento está servindo. Mesmo
  // motivo documentado no `next.config.ts` do gestor.
  distDir: process.env.NODE_ENV === 'production' ? '.next-build' : '.next',

  // Servidor que se basta, porque a Hostinger roda isto como um processo Node
  // comum. A raiz do rastreamento é a do monorepo: sem ela o Next não segue os
  // imports para `packages/*` e o servidor sobe sem o design system.
  output: 'standalone',
  outputFileTracingRoot: join(__dirname, '../..'),
  transpilePackages: ['@marketize/ui'],
  typedRoutes: false,
  poweredByHeader: false,

  /**
   * Os quatro cabeçalhos do gestor, pelo mesmo motivo: não há WAF na frente
   * deste domínio (aditamento do ADR-0001).
   *
   * `X-Frame-Options: DENY` é o que mais importa aqui. Uma página pública de
   * captação embutida num site de terceiro é a receita de um formulário falso
   * com a nossa cara — e a pessoa digitando o número dela achando que está
   * falando com a gente.
   *
   * CSP continua fora pelo mesmo impedimento do gestor: o App Router injeta
   * script inline, e `script-src` restritivo exige nonce por requisição, que
   * exige middleware. Aqui o custo seria menor que no gestor — o app tem duas
   * rotas e nenhum terceiro —, e por isso fica anotado como o próximo passo
   * depois da feira, não como dívida esquecida.
   */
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

  devIndicators: { position: 'bottom-right' },
};

export default config;
