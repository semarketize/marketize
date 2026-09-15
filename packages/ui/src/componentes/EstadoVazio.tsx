import type { ReactNode } from 'react';

/**
 * Vazio tem dois significados neste produto, e tratá-los igual era o erro.
 *
 * **Convite** — o cliente ainda não fez algo, e precisa fazer. Merece a
 * caixa, o peso e a ação primária: é a tela inteira dizendo o que falta.
 * "Vazio é convite" (§4): ilustração sem saída é decoração.
 *
 * **Relato** — a fila do operador está vazia, e isso é boa notícia. Dar a
 * ela a mesma caixa grande transforma "nada pendente" em "algo faltando", e
 * treina o olho a ignorar caixas grandes justamente na superfície onde uma
 * caixa grande deveria significar urgência.
 *
 * A distinção não é estética: vem do trabalho de cada superfície
 * (fluxo-e-navegacao.md §2).
 */
export function EstadoVazio({
  titulo,
  descricao,
  acao,
  previa,
}: {
  titulo: string;
  descricao: string;
  /** Obrigatório no convite: estado vazio sem saída é decoração. */
  acao: ReactNode;
  /**
   * Prévia esmaecida da **forma** do que vai aparecer aqui — normalmente uma
   * `GradeDeCartoes` de `CartaoDeMidia` em carregamento.
   *
   * Não contradiz "ilustração sem saída é decoração" (§4): não é ilustração. É
   * o mesmo raciocínio do "skeleton com a forma do conteúdo final" aplicado ao
   * vazio — mostrar que o lugar tem formato ensina o que esperar, enquanto um
   * desenho bonito só ocupa espaço. A prova é que a prévia muda de tela para
   * tela porque o conteúdo muda; uma ilustração seria a mesma em todas.
   *
   * `aria-hidden` e `pointer-events-none`: é textura de fundo. O texto e a
   * ação continuam sendo a tela inteira para quem não a enxerga.
   */
  previa?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-container border border-line bg-paper">
      {previa !== undefined ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 top-1/3 select-none opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]"
        >
          <div className="px-6">{previa}</div>
        </div>
      ) : null}

      <div className="relative flex flex-col items-start gap-5 px-6 py-10">
        <div className="flex max-w-[62ch] flex-col gap-2">
          <h2 className="text-secao font-semibold text-ink">{titulo}</h2>
          <p className="text-corpo text-muted">{descricao}</p>
        </div>
        {acao}
      </div>
    </div>
  );
}

/**
 * O vazio que é notícia, não pendência. Sem caixa, sem ação primária — uma
 * linha de texto e, quando útil, um caminho discreto.
 */
export function NadaPendente({
  titulo,
  descricao,
  saida,
}: {
  titulo: string;
  descricao: string;
  saida?: ReactNode;
}) {
  return (
    <div role="status" className="flex max-w-[62ch] flex-col gap-2 border-t border-line pt-6">
      <p className="text-corpo font-medium text-ink">{titulo}</p>
      <p className="text-corpo text-muted">{descricao}</p>
      {saida !== undefined ? <div className="mt-1">{saida}</div> : null}
    </div>
  );
}
