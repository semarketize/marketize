import type { ReactNode } from 'react';
import { cn } from '../cn';

/**
 * Barra de aprovação — ADR-0007 §3.
 *
 * "Aprovação do plano em página própria, barra fixa, **sem botão de rejeitar**."
 * As três partes são decisão de arquitetura, não estilo:
 *
 * **Página própria** — o plano é um documento que se lê inteiro antes de
 * decidir; aprovar dentro de um card no meio de outra tela convida ao clique
 * sem leitura.
 *
 * **Barra fixa** — o plano é longo. Uma barra no fim obrigaria a rolar de
 * volta, e obrigar a rolar para decidir é como se produz aprovação por
 * cansaço.
 *
 * **Sem rejeitar** — rejeitar não é um desfecho útil: o cliente não quer
 * *não ter plano*, quer um plano diferente. "Pedir ajuste" abre uma conversa
 * com o agente; "Rejeitar" produziria um beco e uma conta parada. É a mesma
 * razão pela qual a secundária aqui não é destrutiva e não usa a variante
 * de perigo.
 *
 * `sticky bottom-0` dentro do fluxo, não `fixed`: assim ela nunca cobre o fim
 * do documento — o último parágrafo do plano continua legível acima dela.
 */
export function BarraDeAprovacao({
  resumo,
  primaria,
  secundaria,
  className,
}: {
  /** O que está sendo aprovado, em uma linha. Some abaixo do breakpoint. */
  resumo?: ReactNode;
  primaria: ReactNode;
  secundaria?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 -mx-6 mt-4 border-t border-line bg-paper/95 px-6 py-4 backdrop-blur-sm amplo:-mx-8 amplo:px-8',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {resumo !== undefined ? (
          <div className="hidden min-w-0 flex-1 text-apoio text-muted amplo:block">{resumo}</div>
        ) : null}

        <div className="flex flex-1 flex-wrap items-center gap-3 amplo:flex-none">
          {primaria}
          {secundaria}
        </div>
      </div>
    </div>
  );
}
