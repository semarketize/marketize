import { cn } from '../cn';
import { midia } from '../tokens';
import { Icone } from './Icone';
import { Imagem } from '../icones';

export type ProporcaoDeMidia = keyof typeof midia.proporcao;

const PROPORCAO: Record<ProporcaoDeMidia, string> = {
  quadrado: 'aspect-quadrado',
  paisagem: 'aspect-paisagem',
  retrato: 'aspect-retrato',
  capa: 'aspect-capa',
};

type Comuns = {
  proporcao?: ProporcaoDeMidia;
  /** Mostra a superfície de espera pulsando, com a caixa já no tamanho final. */
  carregando?: boolean;
  className?: string;
};

/**
 * `alt` só existe quando há imagem, e aí é obrigatório.
 *
 * O tipo impede os dois erros de uma vez: imagem sem texto alternativo, e
 * texto alternativo descrevendo uma caixa vazia.
 */
export type PropsDeMiniatura =
  (Comuns & { src: string; alt: string }) | (Comuns & { src?: undefined; alt?: never });

/**
 * Miniatura — docs/design-system.md §1.10.
 *
 * A caixa nasce com a proporção final e só depois recebe a imagem. Parece
 * detalhe e não é: criativo é conteúdo do cliente, chega em qualquer dimensão,
 * e uma grade de imagens sem proporção fixa vira escada. Pior, cada imagem que
 * carrega empurra a página — o §4 proíbe isso em uma linha ("nada pisca, nada
 * salta de posição") e mídia é a maior fonte desse salto.
 *
 * Raio `midia` (8px) porque o §1.5 usa a forma para dizer o que a coisa é, e
 * este é o raio reservado a miniatura e avatar em conteúdo.
 *
 * A superfície de espera nunca recebe texto. O rótulo da mídia mora fora da
 * caixa — sobre ela, o contraste dependeria da imagem, que é justamente o que
 * não se pode calcular por código.
 *
 * **Não trata imagem que falha ao carregar**, e isso é deliberado: `onError` é
 * um handler, e handler obrigaria `'use client'` num componente que aparece em
 * toda grade de criativo — empurraria a superfície de mídia inteira para o
 * bundle do cliente para cobrir um caso que o servidor pode evitar não
 * entregando URL quebrada. Se o caso aparecer de verdade, o lugar de resolver é
 * a origem da URL.
 */
export function Miniatura({
  src,
  alt,
  proporcao = 'quadrado',
  carregando = false,
  className,
}: PropsDeMiniatura) {
  // `bg-(--midia-superficie-de-espera)` em vez de uma classe de cor fixa: o
  // token é a fonte, e assim ele tem consumidor de verdade em vez de existir
  // só no CSS gerado.
  const caixa = cn(
    'relative w-full max-w-full overflow-hidden rounded-midia bg-(--midia-superficie-de-espera)',
    PROPORCAO[proporcao],
    className,
  );

  if (carregando || src === undefined) {
    return (
      <div
        className={cn(caixa, 'grid place-items-center', carregando && 'animate-pulse')}
        aria-hidden
      >
        {carregando ? null : <Icone de={Imagem} tamanho="destaque" className="text-line-strong" />}
      </div>
    );
  }

  return (
    <div className={caixa}>
      {/*
        `<img>` e não `next/image`: o pacote não conhece o framework, e a
        miniatura recebe URL de conteúdo do cliente, que `next/image` exigiria
        declarar em configuração de domínio. `Logotipo` usa `next/image` porque
        lá o arquivo é estático e mora dentro do pacote.

        `object-cover` recorta em vez de deformar — um criativo esticado
        comunica menos que um recortado, e a proporção da caixa já é a do
        formato em que o anúncio vai rodar.
      */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full object-cover"
      />
    </div>
  );
}
