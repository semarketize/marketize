import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Vitrine } from './Vitrine';

/**
 * A vitrine do design system.
 *
 * Fora do grupo `(app)` de propósito: ela não é uma tela do produto e não deve
 * herdar a moldura, senão a sidebar disputa espaço com o que está sendo
 * avaliado.
 *
 * `notFound()` em produção fecha a rota de verdade — não é `noindex`, é 404. O
 * RNF-03 exige que o bundle do cliente não carregue o que não é dele, e uma
 * página de componentes com dados fictícios é exatamente isso.
 */
export const metadata: Metadata = {
  title: 'Vitrine · Marketize',
  robots: { index: false, follow: false },
};

export default function PaginaDaVitrine() {
  if (process.env.NODE_ENV === 'production') notFound();

  return <Vitrine />;
}
