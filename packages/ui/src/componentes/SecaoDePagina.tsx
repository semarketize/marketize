import type { ReactNode } from 'react';
import { cn } from '../cn';

/**
 * Seção de página — docs/design-system.md §1.11.
 *
 * A peça que faltava entre `CabecalhoDePagina` (uma por tela) e `Card` (um por
 * item). Sem ela, uma tela com três assuntos vira ou uma pilha de cards sem
 * hierarquia, ou títulos soltos escritos à mão com espaçamentos diferentes em
 * cada arquivo — que foi o que a auditoria encontrou.
 *
 * O §3 já dá a regra que governa isto: "agrupar por espaço em branco primeiro.
 * Card só quando o grupo precisa de fronteira real. É o antídoto ao 'tudo
 * virou card'." A seção agrupa por espaço; quem precisa de fronteira põe
 * `Card` dentro dela.
 *
 * `acao` fica à direita do título, e não embaixo, porque é a posição em que
 * ela não compete com a ação primária da página (§8, uma por tela).
 */
export function SecaoDePagina({
  titulo,
  descricao,
  acao,
  children,
  className,
}: {
  titulo: string;
  descricao?: string;
  /** Ação secundária da seção: "ver tudo", "adicionar". Nunca a primária da tela. */
  acao?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    // `aria-label` é o que faz esta `<section>` virar uma landmark de fato:
    // uma section sem nome acessível não entra na lista de regiões do leitor
    // de tela, e a pessoa perde justamente o atalho que a composição em três
    // níveis existe para oferecer. `aria-label` e não `aria-labelledby` porque
    // este é um Server Component e `useId` não roda aqui — e o título já é uma
    // string, então não se perde nada.
    <section aria-label={titulo} className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div className="flex max-w-[65ch] flex-col gap-1">
          <h2 className="text-secao font-semibold text-ink">{titulo}</h2>
          {descricao !== undefined ? <p className="text-apoio text-muted">{descricao}</p> : null}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

/**
 * Grade de cartões. A utilidade `grade-de-cartoes` mora em `estilos.css` e
 * explica por que não há breakpoint aqui.
 */
export function GradeDeCartoes({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn('grade-de-cartoes', className)}>{children}</div>;
}
