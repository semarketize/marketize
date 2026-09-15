import Image, { type StaticImageData } from 'next/image';
import { Logotipo } from '@marketize/ui';

/**
 * A foto da coluna esquerda.
 *
 * Ainda não existe. Para ligá-la: solte o arquivo nesta pasta e troque as duas
 * linhas abaixo por
 *
 *     import foto from './foto-de-entrada.jpg';
 *     const FOTO: StaticImageData | undefined = foto;
 *
 * Import estático e não caminho em `/public`: assim o `next/image` conhece as
 * dimensões em tempo de build e a coluna não pisca enquanto decodifica.
 *
 * Nada mais precisa mudar. O véu, a posição da marca e o contraste já estão
 * dimensionados para a foto — é por isso que a caixa existe antes dela.
 */
const FOTO: StaticImageData | undefined = undefined;

/**
 * A coluna de mídia da tela de entrada.
 *
 * **Some abaixo de 860px.** Não vira faixa no topo: no piso de suporte de
 * 360px uma faixa de foto empurraria o formulário para baixo da dobra, e a
 * foto é decorativa — quem abriu `/entrar` veio digitar a senha. Por isso a
 * marca reaparece acima do título no celular, em `page.tsx`.
 *
 * O contraste da marca branca aqui está calculado, não estimado. O §1.10 diz
 * que sobre mídia o contraste "dependeria da imagem, que é justamente o que
 * não se pode calcular por código" — e estaria certo, se a imagem entrasse
 * crua. O véu (`veu-de-midia`) corta essa dependência: a 70% de `ink`, a
 * composição mais clara possível é a de uma foto branca inteira, `#545454`,
 * que dá 7,57:1 com branco. Qualquer foto real é mais escura, logo passa.
 * `packages/ui/test/contraste.test.ts` prende esse número.
 */
export function PainelDeMidia() {
  return (
    <div className="relative hidden overflow-hidden bg-(--midia-superficie-de-espera) amplo:block">
      {FOTO === undefined ? null : (
        <Image
          src={FOTO}
          /*
            Decorativa: a coluna não carrega informação que falte no
            formulário ao lado. `alt=""` a remove da árvore de acessibilidade
            em vez de fazer o leitor de tela descrever um ambiente antes de
            chegar ao campo de e-mail.
          */
          alt=""
          fill
          priority
          /*
            `50vw` porque a coluna é metade da janela — e ela só existe acima
            de 860px, então não há caso menor a declarar. Sem isto o Next
            serviria a imagem na largura inteira da tela.
          */
          sizes="50vw"
          className="object-cover"
        />
      )}

      {/*
        Sem foto, isto escurece a superfície de espera em vez da fotografia.
        A marca continua legível — o teste cobre os dois estados — e a caixa
        já está no tamanho final, então ligar a foto depois não move nada.
      */}
      <div aria-hidden className="veu-de-midia absolute inset-0" />

      {/*
        A marca pousa na faixa inferior, que é a região onde o gradiente está
        na opacidade cheia. Alinhada à esquerda como todo o resto da tela.
      */}
      <div className="absolute inset-x-0 bottom-0 p-12">
        <Logotipo tom="branco" altura={34} />
      </div>
    </div>
  );
}
