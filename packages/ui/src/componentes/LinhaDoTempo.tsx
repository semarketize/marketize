import type { ReactNode } from 'react';
import { cn } from '../cn';
import type { LucideIcon } from '../icones';
import { Icone } from './Icone';

export type TomDoEvento = 'agente' | 'pessoa' | 'sistema' | 'bloqueado';

export type EventoDaLinha = {
  id: string;
  titulo: string;
  quando: string;
  tom: TomDoEvento;
  icone?: LucideIcon;
  detalhe?: ReactNode;
};

const TOM: Record<TomDoEvento, { marcador: string; texto: string }> = {
  agente: { marcador: 'bg-signal-600', texto: 'text-signal-700' },
  pessoa: { marcador: 'bg-ink', texto: 'text-ink' },
  sistema: { marcador: 'bg-line-strong', texto: 'text-muted' },
  bloqueado: { marcador: 'bg-rejeitado', texto: 'text-rejeitado' },
};

/**
 * Linha do tempo — docs/design-system.md §1.11.
 *
 * O histórico de uma campanha ou de uma solicitação é uma sequência real, e a
 * espinha contínua é o que mostra isso — a mesma decisão da `Jornada`, com uma
 * diferença: ali os passos são futuros e aqui são passados, então nada abre e
 * nada tem ação.
 *
 * `<ol>` e não `<ul>`: para quem lê por leitor de tela, a ordem é a informação.
 *
 * Cada evento tem marcador **e** texto de tom (o horário e o título já
 * carregam), nunca só a cor do ponto (§1.3).
 */
export function LinhaDoTempo({
  rotulo,
  eventos,
  className,
}: {
  rotulo: string;
  eventos: EventoDaLinha[];
  className?: string;
}) {
  return (
    <ol aria-label={rotulo} className={cn('flex flex-col', className)}>
      {eventos.map((evento, indice) => {
        const ultimo = indice === eventos.length - 1;
        const { marcador, texto } = TOM[evento.tom];

        return (
          <li key={evento.id} className="flex gap-4">
            {/* A espinha: coluna com o marcador e o traço que desce até o próximo. */}
            <div className="flex flex-col items-center" aria-hidden>
              <span
                className={cn(
                  'mt-1.5 grid size-6 shrink-0 place-items-center rounded-controle',
                  evento.icone !== undefined ? marcador : '',
                )}
              >
                {evento.icone !== undefined ? (
                  <Icone de={evento.icone} tamanho="acao" className="text-paper" />
                ) : (
                  <span className={cn('size-1.5 rounded-full', marcador)} />
                )}
              </span>

              {!ultimo ? <span className="w-px flex-1 bg-line" /> : null}
            </div>

            <div className={cn('flex min-w-0 flex-1 flex-col gap-1', ultimo ? 'pb-0' : 'pb-6')}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className={cn('text-corpo font-medium', texto)}>{evento.titulo}</span>
                <span className="text-micro text-muted">{evento.quando}</span>
              </div>

              {evento.detalhe !== undefined ? (
                <div className="max-w-[68ch] text-apoio text-muted">{evento.detalhe}</div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
