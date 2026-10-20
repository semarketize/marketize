import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

/**
 * docs/design-system.md §1.4 — Geist, família única, sem monoespaçada.
 *
 * Carregada por `next/font`, que hospeda os arquivos junto com o app: sem
 * requisição a domínio de terceiro e sem salto de layout na troca da fonte.
 * Numa página que abre pela primeira vez no 4G de um pavilhão de feira, as
 * duas coisas contam mais que em qualquer outra tela do produto.
 */
const geist = Geist({
  subsets: ['latin'],
  variable: '--fonte-geist',
  display: 'swap',
});

/**
 * **Aqui o zoom de pinça fica livre** — e esta é uma divergência deliberada
 * do portal.
 *
 * O portal trava a ampliação porque se comporta como aplicativo instalado
 * (decisão de 12/10/2026). Esta é uma página pública, aberta por quem nunca
 * viu o produto, no celular que a pessoa tem na mão. Travar a ampliação de
 * quem enxerga mal, numa página cuja única função é receber cinco respostas,
 * seria trocar acessibilidade por nada. O zoom automático do iPhone nos campos
 * já está resolvido pelos 16px no `globals.css`.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

const TITULO = 'Pré-cadastro FINC · Marketize';
const DESCRICAO =
  'Marketing feito por agentes de IA para o seu negócio local. Deixe seu contato e comece a conversar com o nosso agente.';

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  /**
   * **Fora do índice de busca, de propósito.** Esta é uma página de campanha
   * de uma feira específica, não conteúdo do produto: indexá-la a deixaria
   * viva em resultado de busca meses depois de a feira acabar, recebendo gente
   * que nunca vai entender de onde veio.
   */
  robots: { index: false, follow: false },
  /**
   * O link vai circular no WhatsApp — alguém no estande manda para um colega.
   * Sem isto ele aparece como URL crua.
   */
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    type: 'website',
    locale: 'pt_BR',
  },
};

export default function LayoutRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}
