import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '../cn';

export type VarianteDeBotao = 'primaria' | 'secundaria' | 'fantasma' | 'perigo';
export type TamanhoDeBotao = 'sm' | 'md' | 'lg';

/**
 * Desabilitado para tudo que não é primária.
 *
 * O design system especifica só o estado desabilitado da primária
 * (`signal-500`, §2). Sem isto, um botão secundário desabilitado ficava
 * visualmente idêntico a um habilitado — a pessoa clica, nada acontece, e
 * ela conclui que o produto está quebrado.
 *
 * Recuado por cor de superfície e de texto, não por `opacity`: opacidade
 * derruba o contraste de tudo junto e de forma imprevisível sobre fundos
 * diferentes. `muted` sobre `mist` dá 4,51:1 — passa a AA por margem
 * apertada, e o teste guarda o número. Controle desabilitado é isento na
 * WCAG, mas ilegível não ajuda ninguém a entender por que não pode clicar.
 */
const DESABILITADO_RECUADO =
  'disabled:border-line disabled:bg-mist disabled:text-muted disabled:hover:bg-mist';

/**
 * docs/design-system.md §2.
 *
 * Raio sempre 999px: o design system usa a forma para dizer o que a coisa é,
 * e o totalmente arredondado é reservado ao que se aperta (§1.5).
 */
const VARIANTE: Record<VarianteDeBotao, string> = {
  primaria: [
    'bg-signal-600 text-paper hover:bg-signal-700 active:bg-signal-800',
    'disabled:bg-signal-500 disabled:hover:bg-signal-500',
  ].join(' '),
  secundaria: [
    'bg-paper text-ink border border-line-strong hover:bg-mist',
    DESABILITADO_RECUADO,
  ].join(' '),
  fantasma: ['bg-transparent text-ink hover:bg-mist', DESABILITADO_RECUADO].join(' '),
  // Perigo é contornado, nunca preenchido: ação destrutiva não deve competir
  // em peso visual com a construtiva — quem está com pressa clica no que pesa
  // mais (§2).
  perigo: [
    'bg-paper text-rejeitado border border-rejeitado hover:bg-rejeitado/5',
    DESABILITADO_RECUADO,
  ].join(' '),
};

const BASE = cn(
  'alvo-de-toque inline-flex items-center justify-center gap-2 rounded-controle',
  'font-medium whitespace-nowrap select-none',
  'transition-colors duration-(--movimento-rapido) ease-out',
  'foco-visivel',
);

const TAMANHO: Record<TamanhoDeBotao, string> = {
  sm: 'h-8 px-3 text-apoio',
  md: 'h-10 px-4 text-corpo',
  lg: 'h-12 px-6 text-corpo',
};

/**
 * `ComponentPropsWithRef` e não `ButtonHTMLAttributes`: o segundo não inclui
 * `ref`, e sem ele todo botão que precisa ser referenciado — o gatilho de um
 * `Popover`, que existe para o "clique fora" saber distinguir o botão do
 * resto da página — precisava ser um `<button>` cru com as classes copiadas à
 * mão. No React 19 `ref` é prop comum, então basta o tipo deixar passar.
 */
export type PropsDeBotao = ComponentPropsWithRef<'button'> & {
  variante?: VarianteDeBotao;
  tamanho?: TamanhoDeBotao;
  /**
   * Estado de carregamento. O rótulo não some — trocar o texto por um
   * spinner tira a única pista do que está acontecendo, e a largura do
   * botão saltaria (§4, "nada salta de posição").
   */
  carregando?: boolean;
  children: ReactNode;
};

/**
 * A aparência do botão, sem o `<button>`.
 *
 * Existe porque navegação é `<a>`, não `<button>`: envolver um botão num link
 * produz `<a><button>`, que é HTML inválido e faz o leitor de tela anunciar
 * dois controles onde há um. Quem navega aplica isto num `Link`; quem executa
 * uma ação usa o componente.
 */
export function aparenciaDeBotao({
  variante = 'secundaria',
  tamanho = 'md',
}: {
  variante?: VarianteDeBotao;
  tamanho?: TamanhoDeBotao;
} = {}): string {
  return cn(BASE, VARIANTE[variante], TAMANHO[tamanho]);
}

export function Botao({
  variante = 'secundaria',
  tamanho = 'md',
  carregando = false,
  disabled,
  className,
  children,
  ...resto
}: PropsDeBotao) {
  return (
    <button
      {...resto}
      disabled={disabled === true || carregando}
      aria-busy={carregando || undefined}
      className={cn(
        BASE,
        'disabled:cursor-not-allowed',
        VARIANTE[variante],
        TAMANHO[tamanho],
        className,
      )}
    >
      {carregando ? <Girando /> : null}
      {children}
    </button>
  );
}

/**
 * `motion-reduce:animate-none` não basta sozinho: sem a animação, um anel
 * parado não comunica espera. Por isso o próprio elemento some e o
 * `aria-busy` no botão carrega a informação.
 */
function Girando() {
  return (
    <span
      aria-hidden
      className={cn(
        'size-4 shrink-0 rounded-full border-2 border-current border-t-transparent',
        'animate-spin motion-reduce:hidden',
      )}
    />
  );
}
