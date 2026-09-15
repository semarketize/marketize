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

/**
 * O nível padrão é `h3` porque o card é o terceiro degrau da composição do
 * ADR-0008 §5: `CabecalhoDePagina` (h1) → `SecaoDePagina` (h2) → `Card` (h3).
 *
 * Era `h2` fixo, e isso produzia dois h2 no mesmo nível sempre que um card
 * caía dentro de uma seção — que é o caso comum. Para quem navega por
 * cabeçalhos, a tela passava a mentir sobre o que está dentro de quê.
 *
 * Um card **fora** de seção pede `como="h2"`: aí o degrau que falta é o do
 * meio, e pular de h1 para h3 é a outra forma de quebrar a mesma hierarquia.
 */
export function TituloDeCard({
  children,
  como: Como = 'h3',
}: {
  children: ReactNode;
  como?: 'h2' | 'h3' | 'h4';
}) {
  return <Como className="text-titulo-de-card font-medium text-ink">{children}</Como>;
}
