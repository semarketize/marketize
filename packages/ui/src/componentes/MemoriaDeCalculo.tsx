import { cn } from '../cn';

export type LinhaDoCalculo = {
  rotulo: string;
  /** Já formatado: "R$ 2.000,00". O domínio formata; o componente alinha. */
  valor: string;
  /** Explica de onde o número saiu. É a memória de cálculo propriamente dita. */
  detalhe?: string;
};

/**
 * Memória de cálculo do fee — docs/design-system.md §3 (Tesler) e §4.
 *
 * O §3 é explícito sobre esta peça: "a complexidade do fee mora no sistema" e
 * o cliente lê `R$ 400 · 20% sobre R$ 2.000`. A faixa aparece **sempre** junto
 * do valor — um fee sem a faixa é um número que a pessoa não tem como
 * conferir, e conferir é exatamente o que ela quer fazer antes de aprovar.
 *
 * Números tabulares e alinhados à direita (§4), com o total separado por uma
 * linha mais forte. Sem cor no total: o §1.2 reserva o azul ao que se aciona,
 * e um número não se aciona.
 *
 * Nada aqui é calculado no componente. Fee nunca sai de valor informado pelo
 * cliente — é verificado por API, e este componente só exibe o que já foi
 * verificado.
 */
export function MemoriaDeCalculo({
  linhas,
  total,
  rodape,
  className,
}: {
  linhas: LinhaDoCalculo[];
  total: LinhaDoCalculo;
  /** Quando cobra, o que acontece depois. Nunca uma promessa que o sistema não cumpre. */
  rodape?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col', className)}>
      <dl className="flex flex-col">
        {linhas.map((linha) => (
          <div
            key={linha.rotulo}
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line py-3"
          >
            <dt className="flex min-w-0 flex-col gap-0.5">
              <span className="text-corpo text-ink">{linha.rotulo}</span>
              {linha.detalhe !== undefined ? (
                <span className="text-apoio text-muted">{linha.detalhe}</span>
              ) : null}
            </dt>
            <dd className="text-corpo text-ink tabular-nums">{linha.valor}</dd>
          </div>
        ))}

        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b-2 border-line-strong py-4">
          <dt className="flex min-w-0 flex-col gap-0.5">
            <span className="text-titulo-de-card font-medium text-ink">{total.rotulo}</span>
            {total.detalhe !== undefined ? (
              <span className="text-apoio text-muted">{total.detalhe}</span>
            ) : null}
          </dt>
          <dd className="text-secao font-semibold text-ink tabular-nums">{total.valor}</dd>
        </div>
      </dl>

      {rodape !== undefined ? (
        <p className="mt-4 max-w-[62ch] text-apoio text-muted">{rodape}</p>
      ) : null}
    </div>
  );
}
