import type { ReactNode } from 'react';
import { cn } from '../cn';

export type TomDeSelo = 'pendente' | 'aprovado' | 'rejeitado' | 'automatico' | 'neutro';

/**
 * O ponto e o texto usam a mesma cor, e ela passa a AA sobre `paper`, `mist` e
 * `signal-50` — as três superfícies onde um selo pousa. Verificado em
 * `test/contraste.test.ts`, não estimado.
 */
const TOM: Record<TomDeSelo, { ponto: string; texto: string }> = {
  pendente: { ponto: 'bg-pendente', texto: 'text-pendente' },
  aprovado: { ponto: 'bg-aprovado', texto: 'text-aprovado' },
  rejeitado: { ponto: 'bg-rejeitado', texto: 'text-rejeitado' },
  automatico: { ponto: 'bg-signal-600', texto: 'text-signal-600' },
  neutro: { ponto: 'bg-line-strong', texto: 'text-muted' },
};

/**
 * Selo de estado — docs/design-system.md §1.3.
 *
 * "Sempre ponto de 6px **mais** texto. Nunca badge colorido grande, nunca cor
 * sozinha." As duas metades da regra fazem trabalho diferente: o texto é o que
 * cumpre a 1.4.1 para quem não distingue as cores, e o ponto é o que permite
 * varrer uma lista de trinta linhas sem ler trinta rótulos.
 *
 * Por isso `children` não é opcional e não há variante só-ícone: um selo sem
 * texto seria cor sozinha, que é o que a regra proíbe.
 *
 * Sem fundo preenchido de propósito. Um badge colorido grande compete com o
 * botão primário pelo mesmo recurso — a atenção que o azul reserva para o que
 * se pode acionar (§1.2) — e um estado não se aciona.
 */
export function Selo({
  tom,
  children,
  className,
}: {
  tom: TomDeSelo;
  /** O rótulo. Obrigatório: sem ele o selo seria cor sozinha. */
  children: ReactNode;
  className?: string;
}) {
  const { ponto, texto } = TOM[tom];

  return (
    <span className={cn('inline-flex items-center gap-2 text-apoio font-medium', texto, className)}>
      <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', ponto)} />
      {children}
    </span>
  );
}
