import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../cn';

/**
 * docs/design-system.md §1.7 — **card não tem sombra.** Separação por borda
 * `line`. Sombra idêntica embaixo de todo card é decoração fingindo de
 * física, e envelhece mal. Sombra é só para o que de fato flutua: dropdown,
 * modal, toast.
 *
 * §1.5 — raio de 16px porque é contêiner.
 */
export function Card({ className, children, ...resto }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...resto} className={cn('rounded-container border border-line bg-paper p-6', className)}>
      {children}
    </div>
  );
}

export function TituloDeCard({ children }: { children: ReactNode }) {
  return <h2 className="text-titulo-de-card font-medium text-ink">{children}</h2>;
}
