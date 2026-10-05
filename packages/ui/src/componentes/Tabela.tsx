import type { ReactNode } from 'react';
import { cn } from '../cn';

export type DensidadeDeTabela = 'confortavel' | 'compacta';

export type ColunaDeTabela<T> = {
  chave: string;
  rotulo: string;
  /** Números vão à direita (§4). Texto fica à esquerda. */
  numerica?: boolean;
  /** Some abaixo do breakpoint. Use para o que é contexto, nunca para a identidade da linha. */
  secundaria?: boolean;
  /**
   * Não pode ser escondida pelo `SeletorDeColunas`. Reservado ao que
   * identifica a linha e ao controle que a governa — sem o nome, uma tabela
   * de campanhas vira uma lista de números sem dono.
   */
  fixa?: boolean;
  celula: (item: T) => ReactNode;
};

/**
 * Tabela — docs/design-system.md §4 e §1.11.
 *
 * `<table>` de verdade, com `<th scope>`: uma grade de `<div>`s obriga quem usa
 * leitor de tela a decorar em qual coluna está, e a tabela de contas do gestor
 * é onde se erra de conta — o risco que o ADR-0002 inteiro existe para conter.
 *
 * Linhas em `raio.estrutura` (0). O §1.5 reserva raio para dizer o que a coisa
 * é, e linha de tabela é estrutura, não contêiner nem controle.
 *
 * Sem zebra. O fundo alternado resolve o rastreamento horizontal que a altura
 * de linha por token já resolve, e cria uma segunda cor de superfície que toda
 * célula colorida passaria a ter de considerar no cálculo de contraste.
 *
 * A rolagem lateral mora num contêiner próprio, não na página: o §12 rejeita
 * rolagem lateral de página, e uma tabela larga é justamente o caso em que ela
 * apareceria sem querer.
 */
export function Tabela<T>({
  rotulo,
  colunas,
  itens,
  chaveDe,
  densidade = 'confortavel',
  vazio,
  className,
}: {
  /** Nomeia a tabela para o leitor de tela. Vira `<caption>` visualmente oculto. */
  rotulo: string;
  colunas: Array<ColunaDeTabela<T>>;
  itens: T[];
  chaveDe: (item: T) => string;
  densidade?: DensidadeDeTabela;
  /** O que mostrar quando não há linhas. Um `NadaPendente` ou `EstadoVazio`. */
  vazio?: ReactNode;
  className?: string;
}) {
  if (itens.length === 0 && vazio !== undefined) return <>{vazio}</>;

  const altura =
    densidade === 'compacta' ? 'h-(--densidade-compacta)' : 'h-(--densidade-confortavel)';

  // `min-w-0` junto do `overflow-x-auto`, e este par não é redundante.
  //
  // Filho de contêiner flex nasce com `min-width: auto`, o que o impede de
  // encolher abaixo do próprio conteúdo — então uma tabela larga **empurra o
  // contêiner**, e a rolagem que deveria ficar dentro dela vaza para a página
  // inteira. Medido a 390px: a página do gerenciador de anúncios rolava na
  // horizontal enquanto a tabela, sozinha, já rolava certo.
  //
  // **`relative` é o terceiro do par, e ele veio depois — pela mesma medição,
  // de novo rolando a 390px.** `overflow` cria contexto de rolagem, mas não
  // containing block: um descendente `position: absolute` resolve sua posição
  // contra o ancestral **posicionado** mais próximo, não contra este `div`. Os
  // rótulos `sr-only` de dentro das células são absolutos, nascem lá pelos
  // 530px da tabela larga, escapam desta caixa e esticam o documento.
  //
  // O sintoma engana: a página rola 143px na horizontal e nada visível está
  // fora da tela, porque o que estourou tem 1px e é invisível por construção.
  return (
    <div className={cn('relative w-full min-w-0 overflow-x-auto', className)}>
      <table className="w-full border-collapse text-corpo">
        <caption className="sr-only">{rotulo}</caption>

        <thead>
          <tr className="border-b border-line-strong">
            {colunas.map((coluna) => (
              <th
                key={coluna.chave}
                scope="col"
                className={cn(
                  'px-3 py-2 text-apoio font-medium whitespace-nowrap text-muted',
                  coluna.numerica === true ? 'text-right' : 'text-left',
                  coluna.secundaria === true && 'hidden amplo:table-cell',
                )}
              >
                {coluna.rotulo}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {itens.map((item) => (
            <tr key={chaveDe(item)} className="border-b border-line last:border-b-0">
              {colunas.map((coluna) => (
                <td
                  key={coluna.chave}
                  className={cn(
                    'px-3 align-middle text-ink',
                    altura,
                    coluna.numerica === true && 'text-right tabular-nums',
                    coluna.secundaria === true && 'hidden amplo:table-cell',
                  )}
                >
                  {coluna.celula(item)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
