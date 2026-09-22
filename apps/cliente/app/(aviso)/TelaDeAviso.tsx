import { Logotipo } from '@marketize/ui';

/**
 * As telas de página inteira que interrompem o uso — §10.
 *
 * Três delas existem: conta bloqueada, sessão expirada e manutenção. São
 * parentes da 404, e por isso repetem a forma dela: marca, o que aconteceu, o
 * que continua garantido, e uma saída de peso maior que a outra.
 *
 * **Sem moldura de app de propósito.** Nenhuma delas pode assumir sessão
 * válida — duas existem justamente porque a sessão não vale. Renderizar o
 * menu lateral aqui ofereceria caminhos que iam dar em erro.
 *
 * `tranquilizador` é o parágrafo que a maioria das telas de estado esquece, e
 * é o que mais importa num produto que gasta dinheiro de anúncio: a pessoa
 * bloqueada quer saber se está torrando verba enquanto não resolve.
 */
export function TelaDeAviso({
  titulo,
  explicacao,
  tranquilizador,
  acoes,
}: {
  titulo: string;
  explicacao: string;
  /** O que continua garantido apesar da interrupção. */
  tranquilizador?: string;
  acoes: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-mist px-6 py-12">
      <div className="w-full max-w-(--medida-largura-de-cartao)">
        <Logotipo altura={34} className="mb-10" />

        <h1 className="text-titulo-de-pagina font-semibold text-ink">{titulo}</h1>

        <p className="mt-3 max-w-[58ch] text-corpo text-muted">{explicacao}</p>

        {tranquilizador !== undefined ? (
          <p className="mt-4 max-w-[58ch] text-corpo text-muted">{tranquilizador}</p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-5">{acoes}</div>
      </div>
    </div>
  );
}
