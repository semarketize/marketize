import type { ReactNode } from 'react';
import { cn } from '../cn';

/**
 * docs/design-system.md §4 — "Skeleton com a forma do conteúdo final. Nada
 * pisca, nada salta de posição."
 *
 * Por isso não existe um `<Spinner>` genérico aqui: spinner não tem a forma
 * do que vem depois, então a página salta quando o conteúdo chega. O
 * esqueleto reserva o espaço exato, e quem escreve a tela dá a ele a forma
 * do que vai substituí-lo.
 */
export function Esqueleto({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'block rounded-campo bg-line',
        // §1.8 — `prefers-reduced-motion` desliga a animação. O bloco cinza
        // continua reservando o espaço, que é a parte que informa.
        'animate-pulse motion-reduce:animate-none',
        className,
      )}
    />
  );
}

/**
 * Envolve os esqueletos de uma região.
 *
 * `aria-busy` mais rótulo em voz ativa: para quem usa leitor de tela a
 * animação não comunica nada, e sem o rótulo a espera vira silêncio. O texto
 * segue §5 — "Montando seu plano estratégico. Leva cerca de 40 segundos",
 * nunca "Carregando...".
 */
export function AreaCarregando({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-label={rotulo} className="flex flex-col gap-3">
      {children}
    </div>
  );
}
