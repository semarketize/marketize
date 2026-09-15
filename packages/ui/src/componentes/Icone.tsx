import type { LucideIcon } from 'lucide-react';
import { cn } from '../cn';
import { icone } from '../tokens';

export type TamanhoDeIcone = keyof typeof icone.escala;

/**
 * `'20px'` -> `20`. O Lucide escreve `width`/`height` como atributo do SVG, e
 * atributo de SVG não lê unidade — passar a string com `px` produz um ícone
 * sem tamanho definido, que herda o do contêiner e some.
 */
const PX = Object.fromEntries(
  Object.entries(icone.escala).map(([nome, valor]) => [nome, Number.parseFloat(valor)]),
) as Record<TamanhoDeIcone, number>;

const TRACO = Number.parseFloat(icone.traco);

export type PropsDeIcone = {
  /** O glifo. Use os nomes curados de `icones.ts`, não o Lucide direto. */
  de: LucideIcon;
  tamanho?: TamanhoDeIcone;
  /**
   * Só preencha quando o ícone for a **única** fonte da informação — botão sem
   * texto, marcador de tipo em lista. Ao lado de um rótulo, deixe vazio: um
   * ícone rotulado ao lado do texto que ele repete faz o leitor de tela
   * anunciar a mesma coisa duas vezes.
   */
  rotulo?: string;
  className?: string;
};

/**
 * Ícone — docs/design-system.md §1.9.
 *
 * Envelope sobre o Lucide, e não uso direto, por três razões que precisam
 * valer em toda tela:
 *
 * 1. **Traço e tamanho saem do token**, não do gosto de quem escreve a tela.
 * 2. **O padrão é invisível ao leitor de tela.** Ícone repete em forma o que o
 *    rótulo diz; anunciá-lo de novo é ruído. Quem quer que ele signifique algo
 *    sozinho precisa dizer isso explicitamente, e é aí que a pessoa para para
 *    pensar se o ícone sozinho basta — quase nunca basta.
 * 3. **O pacote não reexporta o Lucide inteiro.** Só o conjunto curado em
 *    `icones.ts` atravessa, o que impede a interface de acumular seis
 *    desenhos diferentes para a mesma ideia.
 *
 * O traço não é absoluto de propósito: o Lucide escala o traço junto com o
 * tamanho, então 1.5 no viewBox de 24 vira ~1px visual num ícone de 16px. É o
 * que faz o ícone pesar como o corpo de 15px ao lado, em vez de pesar mais.
 */
export function Icone({ de: Glifo, tamanho = 'inline', rotulo, className }: PropsDeIcone) {
  const semantica =
    rotulo === undefined
      ? ({ 'aria-hidden': true } as const)
      : ({ role: 'img', 'aria-label': rotulo } as const);

  return (
    <Glifo
      {...semantica}
      size={PX[tamanho]}
      strokeWidth={TRACO}
      className={cn('shrink-0', className)}
    />
  );
}
