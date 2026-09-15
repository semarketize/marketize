import type { ReactNode } from 'react';
import { cn } from '../cn';

export type OpcaoDeFiltro = {
  valor: string;
  rotulo: string;
  /** Quantos itens a opção traz. Omita quando o número não for barato de saber. */
  contagem?: number;
};

/**
 * Barra de filtros — docs/design-system.md §1.5 e §7.
 *
 * Chips em `raio.controle` (999px) porque o §1.5 reserva o totalmente
 * arredondado ao que se aperta. É a mesma forma do botão de propósito: um
 * filtro é um botão que fica apertado.
 *
 * `aria-pressed` e não `aria-selected`: são botões alternáveis, não itens de
 * uma lista de seleção. O leitor de tela anuncia "pressionado", que é o estado
 * que a pessoa precisa saber ao voltar para a barra depois de ler a lista.
 *
 * O ativo leva fundo tingido **e** peso de texto. Cor sozinha não marca
 * seleção (§4) — e numa barra de seis chips, o azul de fundo é justamente o
 * que some para quem tem baixa visão.
 */
export function BarraDeFiltros({
  rotulo,
  opcoes,
  ativo,
  aoEscolher,
  acoes,
  className,
}: {
  /** Nomeia o grupo: "Filtrar campanhas por estado". */
  rotulo: string;
  opcoes: OpcaoDeFiltro[];
  ativo: string;
  aoEscolher: (valor: string) => void;
  /** Busca, ordenação, alternador de visualização — à direita. */
  acoes?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <div role="group" aria-label={rotulo} className="flex flex-wrap items-center gap-2">
        {opcoes.map((opcao) => {
          const selecionado = opcao.valor === ativo;

          return (
            <button
              key={opcao.valor}
              type="button"
              aria-pressed={selecionado}
              onClick={() => aoEscolher(opcao.valor)}
              className={cn(
                'alvo-de-toque inline-flex h-8 items-center gap-2 rounded-controle px-3 text-apoio',
                'transition-colors duration-(--movimento-rapido) ease-out',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
                selecionado
                  ? 'bg-signal-100 font-medium text-signal-800'
                  : 'bg-paper text-ink border border-line-strong hover:bg-mist',
              )}
            >
              {opcao.rotulo}
              {opcao.contagem !== undefined ? (
                <span
                  className={cn('tabular-nums', selecionado ? 'text-signal-700' : 'text-muted')}
                >
                  {opcao.contagem}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {acoes}
    </div>
  );
}
