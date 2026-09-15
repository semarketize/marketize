'use client';

import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../cn';

export type Aba = { id: string; rotulo: string; contador?: number };

/**
 * Abas — docs/design-system.md §1.11 e fluxo-e-navegacao.md §5.3.
 *
 * O padrão ARIA completo, e cada peça dele paga aluguel: só a aba ativa fica
 * na ordem de tabulação (`tabIndex -1` nas outras), as setas movem entre elas,
 * Home e End saltam para as pontas. Sem isso, uma tela com seis abas obriga
 * quem usa teclado a passar por todas para chegar ao conteúdo.
 *
 * O indicador é uma borda inferior de 2px que desliza — a mesma espessura do
 * filete de atribuição do §4, mas em eixo e cor diferentes, então não
 * competem. Abas em pílula seriam a outra opção e foram recusadas: o §1.5
 * reserva o raio de controle ao que se aperta, e a barra de filtros já usa
 * pílula. Duas coisas com a mesma forma e comportamentos diferentes na mesma
 * tela é como se ensina a pessoa a desconfiar da forma.
 */
export function Abas({
  rotulo,
  abas,
  ativa,
  aoTrocar,
  children,
  className,
}: {
  rotulo: string;
  abas: Aba[];
  ativa: string;
  aoTrocar: (id: string) => void;
  /** O painel da aba ativa. Quem chama decide o que renderizar. */
  children: ReactNode;
  className?: string;
}) {
  const prefixo = useId();
  const lista = useRef<HTMLDivElement>(null);

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const teclas = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!teclas.includes(evento.key)) return;
    evento.preventDefault();

    const atual = abas.findIndex((a) => a.id === ativa);
    const proximo =
      evento.key === 'Home'
        ? 0
        : evento.key === 'End'
          ? abas.length - 1
          : evento.key === 'ArrowRight'
            ? (atual + 1) % abas.length
            : (atual - 1 + abas.length) % abas.length;

    const alvo = abas[proximo];
    if (alvo === undefined) return;

    aoTrocar(alvo.id);
    // O foco acompanha a seleção — é o que o padrão de abas automáticas pede.
    lista.current
      ?.querySelector<HTMLButtonElement>(`#${CSS.escape(`${prefixo}-${alvo.id}`)}`)
      ?.focus();
  };

  return (
    <div className={cn('flex flex-col gap-6', className)}>
      <div
        ref={lista}
        role="tablist"
        aria-label={rotulo}
        onKeyDown={aoTeclar}
        className="flex gap-1 overflow-x-auto border-b border-line"
      >
        {abas.map((aba) => {
          const selecionada = aba.id === ativa;

          return (
            <button
              key={aba.id}
              id={`${prefixo}-${aba.id}`}
              type="button"
              role="tab"
              aria-selected={selecionada}
              aria-controls={`${prefixo}-${aba.id}-painel`}
              tabIndex={selecionada ? 0 : -1}
              onClick={() => aoTrocar(aba.id)}
              className={cn(
                'relative flex shrink-0 items-center gap-2 px-3 pb-3 pt-1 text-corpo whitespace-nowrap',
                'transition-colors duration-(--movimento-rapido) ease-out',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
                selecionada ? 'font-medium text-ink' : 'text-muted hover:text-ink',
              )}
            >
              {aba.rotulo}

              {aba.contador !== undefined ? (
                <span
                  className={cn(
                    'rounded-controle px-1.5 py-0.5 text-micro tabular-nums',
                    selecionada ? 'bg-signal-100 text-signal-800' : 'bg-mist text-muted',
                  )}
                >
                  {aba.contador}
                </span>
              ) : null}

              {/*
                O filete fica sempre no DOM e só muda de escala: assim ele
                desliza em vez de piscar, e a linha de base não salta quando a
                seleção muda.
              */}
              <span
                aria-hidden
                className={cn(
                  'absolute inset-x-0 -bottom-px h-0.5 origin-center rounded-controle bg-signal-600',
                  'transition-transform duration-(--movimento-padrao) ease-out',
                  selecionada ? 'scale-x-100' : 'scale-x-0',
                )}
              />
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${prefixo}-${ativa}-painel`}
        aria-labelledby={`${prefixo}-${ativa}`}
        // `tabIndex={0}` porque o painel pode não ter nada focável dentro, e
        // sem isso a seta não leva a pessoa a lugar nenhum.
        tabIndex={0}
        className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600"
      >
        {children}
      </div>
    </div>
  );
}
