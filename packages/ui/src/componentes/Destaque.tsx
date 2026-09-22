import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Miniatura, type ProporcaoDeMidia } from './Miniatura';

/**
 * A faixa de destaque no topo de uma tela — docs/design-system.md §1.10 e §3.
 *
 * É o herói de `/aprender` ("continue de onde parou") e o cabeçalho de um
 * curso. Uma peça, duas telas.
 *
 * **Por que não dá com `CartaoDeMidia`.** Aquele põe o texto *abaixo* da
 * imagem, dentro de um card com borda, e estica um `::before` sobre o cartão
 * inteiro a partir do título — esse alvo esticado engoliria o botão do herói,
 * e o próprio componente já precisa de `relative z-10` no rodapé para
 * contornar o mesmo problema. Ele também não tem véu nem sobretítulo.
 *
 * **Por que o véu vira componente.** O §1.10 diz que sobre mídia o contraste
 * "dependeria da imagem, que é justamente o que não se pode calcular por
 * código". `veu-de-midia` corta essa dependência, e a garantia mora na
 * *combinação* de cor, opacidade e altura da faixa cheia — `contraste.test.ts`
 * prova o pior caso assumindo os três juntos. O comentário no CSS é explícito:
 * deixar cada tela remontar o gradiente à mão é deixar cada tela quebrar a
 * prova. Um componente é o lugar de guardar uma prova.
 *
 * **Uma por tela.** O §3 invoca Von Restorff, e o efeito só funciona com um
 * item isolado — dois destaques na mesma tela cancelam os dois.
 */
export function Destaque({
  sobretitulo,
  titulo,
  descricao,
  imagem,
  alt,
  proporcao = 'capa',
  acao,
  apoio,
  carregando = false,
  className,
}: {
  /** "Continue de onde parou", "Comece por aqui". Acima do título, menor. */
  sobretitulo?: string;
  titulo: string;
  descricao?: string;
  imagem?: string;
  /** Obrigatório junto com `imagem` — sem ele a foto some do leitor de tela. */
  alt?: string;
  /** Acima de `amplo`. Abaixo disso a imagem é sempre 16/9 — ver a nota. */
  proporcao?: ProporcaoDeMidia;
  /** A ação. `<a>` para navegar, `<button>` para agir — quem chama decide. */
  acao?: ReactNode;
  /** `Medidor`, `Selo`, metadados. Abaixo do título. */
  apoio?: ReactNode;
  carregando?: boolean;
  className?: string;
}) {
  const temImagem = imagem !== undefined && alt !== undefined;

  return (
    <section
      className={cn(
        'overflow-hidden rounded-container border border-line bg-paper',
        // Sem sombra: é uma superfície da página, não uma camada acima dela
        // (§1.7). A separação é a borda, como em todo card daqui.
        className,
      )}
    >
      {/*
        Duas composições, e a escolha entre elas não é de gosto.

        **Acima de `amplo`**: a imagem ocupa a faixa inteira, o véu escurece, e
        o texto pousa na região de opacidade cheia — o único lugar onde o
        contraste está provado.

        **Abaixo**: empilha. Uma faixa 3/1 em 342px de largura tem 114px de
        altura; texto ali fica ilegível e o véu vira uma tarja preta sobre nada.
        Empilhar resolve o contraste eliminando o problema em vez de
        administrá-lo — e a imagem passa a 16/9, que é a proporção que sobrevive
        ao celular.
      */}
      <div className="amplo:relative">
        <div className="amplo:contents">
          <Miniatura
            {...(temImagem ? { src: imagem, alt } : {})}
            proporcao="paisagem"
            carregando={carregando}
            className="rounded-none border-0 amplo:hidden"
          />

          <div className="hidden amplo:block">
            <Miniatura
              {...(temImagem ? { src: imagem, alt } : {})}
              proporcao={proporcao}
              carregando={carregando}
              className="rounded-none border-0"
            />
          </div>
        </div>

        {/* O véu só existe onde o texto pousa sobre a imagem. */}
        {!carregando ? (
          <div aria-hidden className="veu-de-midia absolute inset-0 hidden amplo:block" />
        ) : null}

        {/*
          `carregando` nunca recebe texto: a superfície de espera não pode
          carregar conteúdo (§1.10), e escrever nela produziria texto sobre um
          cinza cuja composição final ninguém conhece.
        */}
        {!carregando ? (
          <div
            className={cn(
              'flex flex-col gap-4 p-6',
              'amplo:absolute amplo:inset-x-0 amplo:bottom-0 amplo:p-10',
            )}
          >
            <div className="flex flex-col gap-2">
              {sobretitulo !== undefined ? (
                <p className="text-apoio font-medium text-muted amplo:text-paper/80">
                  {sobretitulo}
                </p>
              ) : null}

              <h2 className="max-w-[34ch] text-titulo-de-pagina font-semibold text-ink amplo:text-paper">
                {titulo}
              </h2>

              {descricao !== undefined ? (
                <p className="max-w-[58ch] text-corpo text-muted amplo:text-paper/85">
                  {descricao}
                </p>
              ) : null}
            </div>

            {/*
              O apoio herda a cor do contexto — um `Medidor` sobre a faixa
              escura precisaria de tokens próprios, e essa é a razão de ele
              ficar **abaixo** da faixa em telas largas em vez de dentro dela.
            */}
            {apoio !== undefined ? <div className="amplo:hidden">{apoio}</div> : null}

            {acao !== undefined ? <div className="flex flex-wrap gap-3">{acao}</div> : null}
          </div>
        ) : null}
      </div>

      {/*
        O medidor da faixa larga vive aqui, sobre `paper`, e não sobre a foto.
        A barra do `Medidor` usa `signal-600` sobre `mist`; sobre uma
        fotografia escurecida os dois perderiam a relação que o contraste
        calculado garante — e recolorir o componente para este caso criaria uma
        segunda verdade sobre o que a barra significa.
      */}
      {apoio !== undefined && !carregando ? (
        <div className="hidden border-t border-line p-6 amplo:block">{apoio}</div>
      ) : null}
    </section>
  );
}
