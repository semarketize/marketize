/**
 * O `tsc` puro não conhece import de imagem — quem ensina isso é o
 * `next-env.d.ts`, que só existe dentro dos apps. Como o design system é
 * verificado por conta própria, a declaração precisa morar aqui.
 *
 * A forma espelha o `StaticImageData` do Next, que é o que o loader entrega.
 */
declare module '*.png' {
  const conteudo: {
    src: string;
    height: number;
    width: number;
    blurDataURL?: string;
    blurWidth?: number;
    blurHeight?: number;
  };
  export default conteudo;
}
