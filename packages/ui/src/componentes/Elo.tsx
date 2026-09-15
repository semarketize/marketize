import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { cn } from '../cn';

/**
 * A aparência de um link em texto corrido.
 *
 * Exportada como string de classes, e não só como componente, porque
 * navegação interna usa o `Link` do framework — e o design system não conhece
 * o framework. Quem usa aplica `elo` no `Link`; quem aponta para fora usa o
 * componente `Elo`.
 *
 * Sublinhado sempre, não só no hover: dentro de um parágrafo a cor sozinha
 * não distingue link de texto enfatizado (§4, WCAG 1.4.1). O offset de 4px
 * afasta o traço das descendentes para não cortar o "ç" e o "g", que em
 * português aparecem o tempo todo.
 */
export const elo = cn(
  'rounded-sm font-medium text-signal-600 underline underline-offset-4',
  'hover:text-signal-700',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
);

export function Elo({
  className,
  children,
  ...resto
}: AnchorHTMLAttributes<HTMLAnchorElement> & { children: ReactNode }) {
  return (
    <a {...resto} className={cn(elo, className)}>
      {children}
    </a>
  );
}
