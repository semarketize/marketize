import type { ReactNode } from 'react';
import { cn } from '../cn';

/**
 * A jornada de ativação, do cadastro à campanha no ar.
 *
 * É uma espinha contínua, e não uma lista de cards, porque o conteúdo é
 * sequência de verdade — cada passo depende do anterior. Card separado sugere
 * que dá para escolher a ordem, e não dá.
 *
 * O passo atual é o único aberto: traz a explicação e a ação. Os anteriores
 * viram uma linha de texto; os seguintes ficam nomeados mas fechados, para a
 * pessoa saber o tamanho do caminho sem ser convidada a pular etapa.
 *
 * fluxo-e-navegacao.md §1 e §8, arquétipo "painel de estado".
 */

export type EstadoDoPasso = 'concluido' | 'atual' | 'futuro';

export type PassoDaJornada = {
  rotulo: string;
  estado: EstadoDoPasso;
  /** Só o passo atual usa: o que fazer e por quê. */
  detalhe?: ReactNode;
  /** Só o passo atual usa: a ação primária da tela inteira. */
  acao?: ReactNode;
};

export function Jornada({ passos }: { passos: PassoDaJornada[] }) {
  return (
    <ol className="flex flex-col">
      {passos.map((passo, indice) => (
        <Passo
          key={passo.rotulo}
          passo={passo}
          primeiro={indice === 0}
          ultimo={indice === passos.length - 1}
        />
      ))}
    </ol>
  );
}

function Passo({
  passo,
  primeiro,
  ultimo,
}: {
  passo: PassoDaJornada;
  primeiro: boolean;
  ultimo: boolean;
}) {
  const atual = passo.estado === 'atual';

  return (
    <li className="relative flex gap-4">
      {/* A espinha. Desenhada em dois trechos para poder parar no primeiro e
          no último passo — linha que sangra para fora da lista sugere que há
          mais coisa antes ou depois. */}
      <div className="relative flex w-3 shrink-0 justify-center" aria-hidden>
        <span
          className={cn(
            // `line-strong`, não `line`: a espinha diz que os passos são uma
            // sequência, e sequência é informação, não divisória decorativa.
            // `line` sobre `mist` dá 1,12:1 e desaparece — os passos viravam
            // pontos soltos, que é o oposto do que o componente afirma.
            'absolute w-px bg-line-strong/40',
            primeiro ? 'top-3' : 'top-0',
            ultimo ? 'h-3' : 'bottom-0',
          )}
        />
        <Marcador estado={passo.estado} />
      </div>

      <div className={cn('min-w-0 flex-1', ultimo ? 'pb-0' : 'pb-6')}>
        <p
          className={cn(
            'text-corpo',
            atual && 'font-medium text-ink',
            passo.estado === 'concluido' && 'text-muted',
            passo.estado === 'futuro' && 'text-muted',
          )}
        >
          {passo.rotulo}
          {/* Estado por texto além da forma do marcador: cor e forma sozinhas
              não bastam quando o marcador tem 8px (§4, WCAG 1.4.1). */}
          {passo.estado === 'concluido' ? (
            <span className="ml-2 text-apoio text-muted">feito</span>
          ) : null}
          {atual ? <span className="sr-only"> — passo atual</span> : null}
        </p>

        {atual && passo.detalhe !== undefined ? (
          <div className="mt-2 max-w-[62ch] text-corpo text-muted">{passo.detalhe}</div>
        ) : null}

        {atual && passo.acao !== undefined ? <div className="mt-5">{passo.acao}</div> : null}
      </div>
    </li>
  );
}

function Marcador({ estado }: { estado: EstadoDoPasso }) {
  if (estado === 'atual') {
    return (
      <span className="relative mt-1.5 size-3 shrink-0 rounded-full bg-signal-600 ring-4 ring-mist" />
    );
  }
  if (estado === 'concluido') {
    return (
      <span className="relative mt-1.5 size-3 shrink-0 rounded-full bg-line-strong ring-4 ring-mist" />
    );
  }
  return (
    <span className="relative mt-1.5 size-3 shrink-0 rounded-full border border-line-strong bg-mist ring-4 ring-mist" />
  );
}
