'use client';

import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { cn } from '../cn';

/**
 * Painel flutuante ancorado a um gatilho — docs/design-system.md §1.7 e §7.
 *
 * Onde o `Modal` interrompe (foco preso, fundo inerte, sombra de 0 16px 48px),
 * o `Popover` acompanha: quem abre continua podendo rolar a página, ler o que
 * está atrás e sair clicando em qualquer lugar. É a diferença entre uma
 * pergunta que exige resposta e uma informação que se consulta de passagem —
 * a primeira é notificação de campanha pausada pedindo decisão; a segunda é
 * a lista de notificações em si.
 *
 * Por isso é `<dialog>` aberto por `.show()`, não `.showModal()`: sem
 * `::backdrop`, sem promoção à camada superior, sem inércia no resto do
 * documento. O preço de abrir mão disso é que nada vem de graça — foco,
 * Esc e clique fora são geridos aqui à mão, ao contrário do `Modal`.
 *
 * **A escada de camadas, e por que o painel está em 45.** O sistema empilha
 * assim: 10 é cabeçalho grudado dentro do conteúdo, 30 é a estrutura fixa
 * (sidebar), 40 é o que flutua o tempo todo (o botão de ajuda, a `Dica`), 50
 * é anúncio do sistema (aviso, faixa de offline). O painel precisa ficar
 * acima do que flutua — foi medido: em `z-20` o botão de ajuda, que é `z-40`,
 * cobria o rodapé do painel de colunas — e abaixo do aviso, que interrompe.
 * Sobra o degrau entre os dois.
 *
 * **Contrato de posição:** quem chama envolve o gatilho e o `Popover` juntos
 * num `<div className="relative">`. O painel se ancora a esse contêiner, não
 * ao gatilho diretamente — é o mesmo motivo por trás de `Confirmacao` não
 * saber onde a tela vai renderizá-la.
 */
export function Popover({
  aberto,
  aoFechar,
  titulo,
  gatilho,
  abrirPara = 'cima',
  alinhar = 'inicio',
  id,
  className,
  children,
}: {
  aberto: boolean;
  aoFechar: () => void;
  /**
   * Nome acessível do painel, via `aria-label`. Não renderiza título visível
   * — quem chama decide se e como mostrar um cabeçalho dentro de `children`,
   * porque nem todo painel precisa de um (um menu de ações simples não pede
   * o mesmo tratamento que uma lista de notificações).
   */
  titulo: string;
  /**
   * O elemento que abre o painel. Fica de fora do "clique fora": sem isto, o
   * próprio clique que reabre o painel primeiro o fecharia — `mousedown` no
   * gatilho dispara o fechamento antes de o `click` do gatilho processar, e
   * os dois juntos deixariam o botão preso num ciclo de abre-fecha-abre.
   */
  gatilho: RefObject<HTMLElement | null>;
  /** Para onde o painel se abre a partir do contêiner. `cima` é o caso de um
   * gatilho no rodapé de uma lista, onde abrir para baixo sairia da tela. */
  abrirPara?: 'cima' | 'baixo';
  /**
   * Por qual borda o painel se alinha ao contêiner.
   *
   * O painel tem largura própria (22rem), então alinhar pelo início o joga
   * para a direita a partir do gatilho — e um gatilho encostado na borda
   * direita da tela põe o painel fora dela. `fim` alinha pela direita, que é
   * o que um botão no canto de uma barra de ferramentas precisa.
   */
  alinhar?: 'inicio' | 'fim';
  /** Para o gatilho referenciar via `aria-controls`, no mesmo padrão da
   * gaveta de navegação em `Superficie.tsx`. */
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const painel = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const alvo = painel.current;
    if (alvo === null) return;

    if (aberto && !alvo.open) {
      alvo.show();
      // `.show()` não garante foco no painel em todo motor — ao contrário de
      // `.showModal()`, que o faz de graça. Focar aqui é o que faz o leitor
      // de tela anunciar o título assim que o painel abre, em vez de deixar
      // o foco preso no botão enquanto o conteúdo muda ao redor dele.
      alvo.focus();
    }
    if (!aberto && alvo.open) alvo.close();
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;

    function aoTeclar(evento: KeyboardEvent): void {
      if (evento.key === 'Escape') aoFechar();
    }

    // `mousedown`, não `click`: precisa resolver antes do `click` do gatilho,
    // que é quem decide se o painel deveria estar aberto ou fechado depois
    // deste gesto.
    function aoClicarFora(evento: MouseEvent): void {
      const alvoDoClique = evento.target as Node;
      const dentroDoPainel = painel.current?.contains(alvoDoClique) === true;
      const noGatilho = gatilho.current?.contains(alvoDoClique) === true;
      if (!dentroDoPainel && !noGatilho) aoFechar();
    }

    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('mousedown', aoClicarFora);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('mousedown', aoClicarFora);
    };
  }, [aberto, aoFechar, gatilho]);

  return (
    <dialog
      ref={painel}
      id={id}
      aria-label={titulo}
      // Rede de segurança para o fechamento que não passa pelos caminhos
      // acima — mesmo raciocínio do `Modal`: sem isto, um `close()` externo
      // deixaria o estado de quem chama dizendo "aberto" com o painel já
      // fechado.
      onClose={() => {
        if (aberto) aoFechar();
      }}
      className={cn(
        // `display: flex` mora em `popover-do-sistema`, sob `[open]` — não
        // aqui. Ver o comentário da utilidade em estilos.css.
        // `100vw-3rem` é a largura do conteúdo no piso de 390px: a página
        // respira 24px de cada lado, medido. Com `2rem` o painel ficava 10px
        // mais largo que o conteúdo e vazava por uma das calhas — e o
        // `overflow-x: clip` da moldura cortaria esses 10px em vez de rolar,
        // que é pior do que estourar, porque some em silêncio.
        'popover-do-sistema absolute z-45 w-[min(22rem,calc(100vw-3rem))] flex-col overflow-hidden',
        'rounded-container border border-line bg-paper p-0 text-ink shadow-dropdown',
        abrirPara === 'cima' ? 'bottom-full mb-2' : 'top-full mt-2',
        // `left-auto` junto do `right-0` não é redundância: o estilo do
        // próprio `<dialog>` no navegador já traz `inset-inline: 0`, e com
        // left e right ambos em 0 mais uma largura explícita o CSS resolve o
        // excesso ignorando o `right`. Medido: o painel saía 192px para fora
        // da janela de 1440px.
        alinhar === 'fim' ? 'right-0 left-auto' : 'left-0 right-auto',
        className,
      )}
    >
      {children}
    </dialog>
  );
}
