import { cn } from '../cn';
import { Icone } from './Icone';
import { Descendo, Subindo } from '../icones';

export type SentidoDaVariacao = 'subiu' | 'desceu' | 'estavel';

/**
 * Sobe nem sempre é bom.
 *
 * Custo por resultado subindo é má notícia; conversões subindo é boa. Amarrar
 * a cor ao sentido da seta produziria verde em cima de um custo em alta, que é
 * pior do que não colorir nada. Quem usa o componente diz o que aquilo
 * significa; o componente não adivinha pela direção.
 */
export type LeituraDaVariacao = 'boa' | 'ruim' | 'neutra';

const TOM: Record<LeituraDaVariacao, string> = {
  boa: 'text-aprovado',
  ruim: 'text-rejeitado',
  neutra: 'text-muted',
};

/**
 * Métrica — docs/design-system.md §4 ("Números") e §1.11.
 *
 * Números tabulares e alinhados, `R$` com duas casas: o `font-variant-numeric`
 * já é global (`estilos.css`), então uma coluna de métricas alinha por dígito
 * sem esforço adicional.
 *
 * A variação traz **seta e sinal textual**, não só cor. Uma pessoa com
 * daltonismo vermelho-verde lê exatamente esta tela para decidir se aumenta a
 * verba — é o caso em que a 1.4.1 deixa de ser conformidade e vira o produto
 * funcionando ou não.
 */
export function Metrica({
  rotulo,
  valor,
  variacao,
  sentido = 'estavel',
  leitura = 'neutra',
  apoio,
  className,
}: {
  rotulo: string;
  /** Já formatado: "R$ 2.000,00", "4,3%", "128". A formatação é do domínio. */
  valor: string;
  /** Já formatada e sem sinal: "12%". O sinal vem do `sentido`. */
  variacao?: string;
  sentido?: SentidoDaVariacao;
  leitura?: LeituraDaVariacao;
  /** Contexto curto: "últimos 7 dias". */
  apoio?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <p className="text-apoio text-muted">{rotulo}</p>
      <p className="text-titulo-de-pagina font-semibold text-ink tabular-nums">{valor}</p>

      {variacao !== undefined ? (
        <p className={cn('inline-flex items-center gap-1.5 text-apoio', TOM[leitura])}>
          {sentido !== 'estavel' ? (
            <Icone de={sentido === 'subiu' ? Subindo : Descendo} tamanho="inline" />
          ) : null}
          {/*
            O sinal em texto é o que sobrevive à cor e à seta. Sem ele, quem lê
            por leitor de tela ouve "12%" sem saber para que lado.
          */}
          <span className="tabular-nums">
            {sentido === 'subiu' ? '+' : sentido === 'desceu' ? '−' : ''}
            {variacao}
          </span>
          {apoio !== undefined ? <span className="text-muted">· {apoio}</span> : null}
        </p>
      ) : apoio !== undefined ? (
        <p className="text-apoio text-muted">{apoio}</p>
      ) : null}
    </div>
  );
}
