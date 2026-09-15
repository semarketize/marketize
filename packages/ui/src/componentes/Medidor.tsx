import { cn } from '../cn';

/**
 * Medidor de progresso — docs/design-system.md §1.2 e §3 (Zeigarnik e
 * gradiente de meta).
 *
 * O preenchimento é `signal-600` porque o §1.2 reserva o azul ao que a pessoa
 * pode acionar — e progresso é exatamente isso: o resultado do que ela fez e o
 * convite ao próximo passo. É o único uso do azul que não é um controle.
 *
 * O ADR-0007 §2 manda o onboarding começar em 1/4 com progresso concedido na
 * largada, e o §3 explica por quê: uma barra que nasce vazia parece um trabalho
 * que nem começou. Quem chama passa `de`/`ate` já com a concessão embutida — o
 * componente não inventa progresso que não existe.
 *
 * O rótulo textual não é opcional. Barra é forma; o número é o que sobrevive à
 * ampliação, ao leitor de tela e ao daltonismo.
 */
export function Medidor({
  rotulo,
  de,
  ate,
  descricao,
  className,
}: {
  /** Nomeia o que progride: "Contexto do negócio", "Módulo 2". */
  rotulo: string;
  de: number;
  ate: number;
  /** Substitui o "3 de 4" padrão quando o domínio pede outra forma. */
  descricao?: string;
  className?: string;
}) {
  const total = ate > 0 ? ate : 1;
  const atual = Math.min(Math.max(de, 0), total);
  const proporcao = Math.round((atual / total) * 100);
  const texto = descricao ?? `${atual} de ${total}`;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-apoio font-medium text-ink">{rotulo}</p>
        <p className="text-apoio text-muted tabular-nums">{texto}</p>
      </div>

      <div
        role="progressbar"
        aria-valuenow={atual}
        aria-valuemin={0}
        aria-valuemax={total}
        // O texto visível já diz "3 de 4"; sem o rótulo acessível, o leitor de
        // tela anunciaria uma barra sem dizer de quê.
        aria-label={rotulo}
        aria-valuetext={texto}
        className="h-1.5 w-full overflow-hidden rounded-controle bg-line"
      >
        <div
          className="preenchimento-do-medidor h-full rounded-controle bg-signal-600"
          style={{ width: `${proporcao}%` }}
        />
      </div>
    </div>
  );
}
