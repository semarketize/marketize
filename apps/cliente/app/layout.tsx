import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

/**
 * docs/design-system.md §1.4 — Geist, família única, sem monoespaçada.
 *
 * Carregada por `next/font`, que hospeda os arquivos junto com o app: sem
 * requisição a domínio de terceiro, sem salto de layout na troca da fonte.
 * `display: 'swap'` mostra o texto na pilha de sistema enquanto a Geist
 * chega, em vez de deixar a tela em branco.
 *
 * Resolve a pendência registrada no CLAUDE.md ("confirmar que Geist carrega
 * em produção"): a variável abaixo alimenta `--font-sans` no design system,
 * e a pilha de fallback continua declarada caso o carregamento falhe.
 */
const geist = Geist({
  subsets: ['latin'],
  variable: '--fonte-geist',
  display: 'swap',
});

/**
 * Sem zoom de pinça, como app (decisão do Marco, 12/10/2026, depois de saber
 * que trava a ampliação para quem enxerga mal). O zoom automático do iPhone
 * nos campos já estava resolvido com letra de 16px.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: 'Marketize',
  description: 'Marketing feito por agentes de IA para o seu negócio local.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}
