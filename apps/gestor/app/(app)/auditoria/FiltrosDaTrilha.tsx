import Link from 'next/link';
import { cn } from '@marketize/ui';
import {
  PERIODOS,
  ROTULO_DO_PERIODO,
  type AutorDaTrilha,
  type PeriodoDaTrilha,
} from '../../_dados/auditoria';

/**
 * Os filtros da trilha — período e autor.
 *
 * **Links, e componente de servidor.** O estado mora na URL, então navegar é a
 * operação correta: cada recorte tem endereço próprio para colar num chamado
 * ("olha o que aconteceu na terça"), sobrevive à recarga, e nada disto desce
 * para o navegador. É o mesmo argumento do alternador de estado em `_dev`.
 *
 * Não usa `BarraDeFiltros` do design system porque aquele componente recebe
 * `aoEscolher` — é botão, e botão precisaria de cliente. A forma do chip é a
 * mesma de propósito (§1.5: o totalmente arredondado é o que se aperta), e o
 * ativo leva fundo tingido **mais** peso de texto, porque cor sozinha não
 * marca seleção (§4).
 *
 * `aria-current` e não `aria-pressed`: são links de navegação, não
 * alternadores.
 */
export function FiltrosDaTrilha({
  periodo,
  ator,
  atores,
}: {
  periodo: PeriodoDaTrilha;
  ator: string | undefined;
  atores: AutorDaTrilha[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <Grupo rotulo="Filtrar a trilha por período">
        {PERIODOS.map((opcao) => (
          <Chip
            key={opcao}
            href={enderecoDe({ periodo: opcao, ator })}
            ativo={opcao === periodo}
            rotulo={ROTULO_DO_PERIODO[opcao]}
          />
        ))}
      </Grupo>

      {/*
        A lista de autores sai da própria trilha, não do cadastro de
        operadores: o filtro só oferece quem tem o que mostrar, e quem já foi
        excluído do `users` continua aparecendo — que é exatamente quem alguém
        poderia querer esconder.

        Com um autor só, a barra não decide nada e só ocupa espaço.
      */}
      {atores.length > 1 ? (
        <Grupo rotulo="Filtrar a trilha por quem agiu">
          <Chip
            href={enderecoDe({ periodo, ator: undefined })}
            ativo={ator === undefined}
            rotulo="Todos"
          />
          {atores.map((candidato) => (
            <Chip
              key={candidato.id}
              href={enderecoDe({ periodo, ator: candidato.id })}
              ativo={candidato.id === ator}
              rotulo={candidato.nome}
              contagem={candidato.eventos}
            />
          ))}
        </Grupo>
      ) : null}
    </div>
  );
}

function Grupo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={rotulo} className="flex flex-wrap items-center gap-2">
      {children}
    </div>
  );
}

function Chip({
  href,
  ativo,
  rotulo,
  contagem,
}: {
  href: string;
  ativo: boolean;
  rotulo: string;
  contagem?: number;
}) {
  return (
    <Link
      href={href}
      {...(ativo ? { 'aria-current': 'page' as const } : {})}
      className={cn(
        'alvo-de-toque inline-flex h-8 items-center gap-2 rounded-controle px-3 text-apoio',
        'transition-colors duration-(--movimento-rapido) ease-out',
        'foco-visivel',
        ativo
          ? 'bg-signal-100 font-medium text-signal-800'
          : 'border border-line-strong bg-paper text-ink hover:bg-mist',
      )}
    >
      {rotulo}
      {contagem !== undefined ? (
        <span className={cn('tabular-nums', ativo ? 'text-signal-700' : 'text-muted')}>
          {contagem}
        </span>
      ) : null}
    </Link>
  );
}

/**
 * O endereço de um recorte.
 *
 * O período vai sempre, inclusive quando é o padrão: um link sem ele voltaria
 * ao padrão de leitura em vez de manter o que a pessoa escolheu, e trocar de
 * autor perderia o período.
 */
function enderecoDe({
  periodo,
  ator,
}: {
  periodo: PeriodoDaTrilha;
  ator: string | undefined;
}): string {
  const params = new URLSearchParams({ periodo });
  if (ator !== undefined) params.set('ator', ator);
  return `/auditoria?${params.toString()}`;
}
