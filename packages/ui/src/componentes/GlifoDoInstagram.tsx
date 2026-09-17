import { forwardRef } from 'react';
import type { LucideProps } from 'lucide-react';

/**
 * O único glifo de marca do pacote — exceção deliberada ao ADR-0008, e não
 * um furo nele.
 *
 * O ADR fecha o conjunto de ícones no que o Lucide exporta, e o motivo
 * registrado é evitar que a interface acumule seis desenhos diferentes para a
 * mesma ideia. Aqui a ideia **é** a marca: pedido explícito de que o ícone do
 * Gerenciagram seja idêntico ao logo do Instagram, não um "parecido" dentro do
 * conjunto curado — o que `Camera`, a escolha anterior, deliberadamente não
 * cumpria.
 *
 * **Por que não é um SVG solto na tela.** O contrato de `Icone` (§1.9) exige
 * um componente que aceite `size`, `strokeWidth` e `className` e devolva um
 * `<svg>` — exatamente o formato de todo ícone do Lucide. Construído com
 * `forwardRef` e a mesma prop `LucideProps`, este componente satisfaz o tipo
 * `LucideIcon` ponto a ponto: entra em `icones.ts` como qualquer outro glifo,
 * sem exigir nenhuma mudança em `Icone.tsx`, e herda de graça a escala de
 * tamanho, o traço do token e a semântica de acessibilidade que os demais já
 * têm.
 *
 * **O desenho.** O traçado é o glifo monocromático clássico do Instagram —
 * quadrado arredondado, o círculo da lente, o ponto do flash no canto — não o
 * ícone de app colorido com gradiente. Um preenchimento cheio destoaria de
 * todo o resto da barra lateral, que é traço único em `currentColor`; o
 * glifo de contorno é o que já circula como a versão monocromática oficial
 * da marca, e é o que se encaixa num sistema onde cor vem do token de texto,
 * não do próprio ícone.
 */
export const GlifoDoInstagram = forwardRef<SVGSVGElement, LucideProps>(
  ({ size = 24, strokeWidth = 2, color = 'currentColor', className, ...resto }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...resto}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  ),
);

GlifoDoInstagram.displayName = 'GlifoDoInstagram';
