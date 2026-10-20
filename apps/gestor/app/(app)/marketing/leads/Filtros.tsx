import Link from 'next/link';
import { cn } from '@marketize/ui';
import {
  ESTADOS,
  ROTULO_DO_ESTADO,
  type EstadoNoFunil,
  type EtiquetaComContagem,
} from '../../../_dados/leads';

export type Recorte = {
  origem: string | undefined;
  etiqueta: string | undefined;
  estado: EstadoNoFunil | undefined;
  busca: string | undefined;
};

/**
 * Os filtros do CRM — campanha, lista, situação e busca.
 *
 * **Links, e componente de servidor**, pelo mesmo argumento da trilha: o
 * estado mora na URL, cada recorte tem endereço próprio para colar num
 * chamado, sobrevive à recarga, e nada disto desce para o navegador.
 *
 * A busca é um `form` com `method="get"`, que é a única parte que o HTML já
 * resolve sozinho — e os filtros ativos viajam nele como campos ocultos, para
 * procurar um nome não jogar fora a campanha que a pessoa escolheu.
 */
export function Filtros({
  recorte,
  origens,
  etiquetas,
}: {
  recorte: Recorte;
  origens: string[];
  etiquetas: EtiquetaComContagem[];
}) {
  return (
    <div className="flex flex-col gap-4">
      {/*
        A campanha só aparece quando há mais de uma. Com uma só, a barra não
        decide nada e ocupa a primeira linha da tela com uma escolha que não
        existe.
      */}
      {origens.length > 1 ? (
        <Grupo rotulo="Filtrar por campanha">
          <Chip
            href={enderecoDe({ ...recorte, origem: undefined })}
            ativo={recorte.origem === undefined}
            rotulo="Todas as campanhas"
          />
          {origens.map((origem) => (
            <Chip
              key={origem}
              href={enderecoDe({ ...recorte, origem })}
              ativo={origem === recorte.origem}
              rotulo={origem}
            />
          ))}
        </Grupo>
      ) : null}

      <Grupo rotulo="Filtrar por situação">
        <Chip
          href={enderecoDe({ ...recorte, estado: undefined })}
          ativo={recorte.estado === undefined}
          rotulo="Todos"
        />
        {ESTADOS.map((estado) => (
          <Chip
            key={estado}
            href={enderecoDe({ ...recorte, estado })}
            ativo={estado === recorte.estado}
            rotulo={ROTULO_DO_ESTADO[estado]}
          />
        ))}
      </Grupo>

      {/*
        As listas saem das etiquetas que existem, com a contagem de cada uma —
        o filtro só oferece o que tem resultado.
      */}
      {etiquetas.length > 1 ? (
        <Grupo rotulo="Filtrar por lista">
          <Chip
            href={enderecoDe({ ...recorte, etiqueta: undefined })}
            ativo={recorte.etiqueta === undefined}
            rotulo="Todas as listas"
          />
          {etiquetas.map((e) => (
            <Chip
              key={e.id}
              href={enderecoDe({ ...recorte, etiqueta: e.id })}
              ativo={e.id === recorte.etiqueta}
              rotulo={e.nome}
              contagem={e.quantos}
            />
          ))}
        </Grupo>
      ) : null}

      <form method="get" action="/marketing/leads" className="flex flex-wrap items-center gap-2">
        {recorte.origem !== undefined ? (
          <input type="hidden" name="origem" value={recorte.origem} />
        ) : null}
        {recorte.estado !== undefined ? (
          <input type="hidden" name="estado" value={recorte.estado} />
        ) : null}
        {recorte.etiqueta !== undefined ? (
          <input type="hidden" name="etiqueta" value={recorte.etiqueta} />
        ) : null}

        <label htmlFor="busca" className="sr-only">
          Procurar por nome, negócio ou telefone
        </label>
        <input
          id="busca"
          name="busca"
          type="search"
          defaultValue={recorte.busca ?? ''}
          placeholder="Procurar por nome, negócio ou telefone"
          className="h-9 w-full max-w-sm rounded-controle border border-line-strong bg-paper px-3 text-corpo text-ink placeholder:text-muted foco-visivel"
        />
        <button
          type="submit"
          className="alvo-de-toque inline-flex h-9 items-center rounded-controle border border-line-strong bg-paper px-3 text-apoio text-ink hover:bg-mist foco-visivel"
        >
          Procurar
        </button>
        {recorte.busca !== undefined && recorte.busca !== '' ? (
          <Link
            href={enderecoDe({ ...recorte, busca: undefined })}
            className="text-apoio text-muted underline underline-offset-2 hover:text-ink foco-visivel"
          >
            limpar
          </Link>
        ) : null}
      </form>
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
        'transition-colors duration-(--movimento-rapido) ease-out foco-visivel',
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

/** O endereço de um recorte. Trocar um filtro nunca perde os outros. */
export function enderecoDe(recorte: Recorte, base = '/marketing/leads'): string {
  const params = new URLSearchParams();
  if (recorte.origem !== undefined) params.set('origem', recorte.origem);
  if (recorte.estado !== undefined) params.set('estado', recorte.estado);
  if (recorte.etiqueta !== undefined) params.set('etiqueta', recorte.etiqueta);
  if (recorte.busca !== undefined && recorte.busca !== '') params.set('busca', recorte.busca);

  const consulta = params.toString();
  return consulta === '' ? base : `${base}?${consulta}`;
}
