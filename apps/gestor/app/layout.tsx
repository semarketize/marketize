import type { Metadata } from 'next';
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

export const metadata: Metadata = {
  title: 'Marketize · Gestor',
  description: 'Painel de operação.',
  // O painel administrativo acessa todas as contas de clientes. Ele não é
  // conteúdo público e não deve aparecer em buscador nenhum.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}
