'use client';

import { useId, useRef, useState } from 'react';
import { cn } from '../cn';
import { Dica } from './Dica';
import { Icone } from './Icone';
import { Descer, Subir } from '../icones';

/**
 * Reordenar um item de lista sem arrastar — docs/design-system.md §1.9 e §8.
 *
 * **Por que não drag-and-drop.** Arrastar é ruim no celular, quase impossível
 * por teclado, e ficar acessível exige um padrão ARIA inteiro com anúncios de
 * posição e teclas alternativas. Pagar isso para reordenar cinco aulas é
 * inversão de custo — o mesmo resultado sai de dois botões.
 *
 * **Por que é componente e não dois `Botao` soltos.** O desenho seria trivial
 * de repetir; o contrato não. Três garantias moram aqui:
 *
 * 1. **Anúncio.** Quem usa leitor de tela não vê o item mudar de lugar. Sem um
 *    `role="status"` dizendo "movida para a posição 2 de 5", a ação não
 *    produz nenhuma notícia.
 * 2. **Desabilita nas pontas, não some.** Mesmo argumento já escrito no
 *    `Carrossel`: controle que aparece e some faz a pessoa duvidar do que viu.
 * 3. **O foco não cai no vazio.** Quando o item chega à ponta, o botão que
 *    acabou de ser acionado fica `disabled` — e o navegador manda o foco para
 *    o `<body>`, tirando a pessoa da lista. É o erro que quase toda
 *    implementação de reordenação comete, e o motivo principal de isto ser um
 *    componente: reimplementado em três lugares, ficaria certo em nenhum.
 */
export function ControleDeOrdem({
  rotuloDoItem,
  posicao,
  total,
  aoSubir,
  aoDescer,
  className,
}: {
  /** Nomeia o item no anúncio: `Aula “Luz e fundo”`. */
  rotuloDoItem: string;
  /** 1-based. */
  posicao: number;
  total: number;
  aoSubir: () => void;
  aoDescer: () => void;
  className?: string;
}) {
  const [anuncio, setAnuncio] = useState('');
  const idDoAnuncio = useId();

  const botaoSubir = useRef<HTMLButtonElement>(null);
  const botaoDescer = useRef<HTMLButtonElement>(null);

  const noTopo = posicao <= 1;
  const noFim = posicao >= total;

  const mover = (direcao: 'cima' | 'baixo') => {
    const destino = direcao === 'cima' ? posicao - 1 : posicao + 1;

    if (direcao === 'cima') aoSubir();
    else aoDescer();

    setAnuncio(`${rotuloDoItem} movido para a posição ${String(destino)} de ${String(total)}.`);

    // Se o destino é uma ponta, o botão acionado vai desabilitar no próximo
    // render e o foco cairia no `<body>`. Passar para o irmão mantém a pessoa
    // dentro da lista, de onde ela pode continuar movendo na outra direção.
    const virouPonta = direcao === 'cima' ? destino <= 1 : destino >= total;
    if (virouPonta) {
      const irmao = direcao === 'cima' ? botaoDescer : botaoSubir;
      window.setTimeout(() => irmao.current?.focus(), 0);
    }
  };

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {/* A posição fica visível e muda de lugar — o feedback é o número, não
          uma animação. Movimento decorativo é proibido (§1.8). */}
      <span className="mr-1 text-micro text-muted tabular-nums" aria-hidden>
        {posicao}/{total}
      </span>

      <Dica texto="Mover para cima">
        <button
          ref={botaoSubir}
          type="button"
          onClick={() => mover('cima')}
          disabled={noTopo}
          aria-label={`Mover ${rotuloDoItem} para cima`}
          aria-describedby={idDoAnuncio}
          className={ESTILO}
        >
          <Icone de={Subir} tamanho="acao" />
        </button>
      </Dica>

      <Dica texto="Mover para baixo">
        <button
          ref={botaoDescer}
          type="button"
          onClick={() => mover('baixo')}
          disabled={noFim}
          aria-label={`Mover ${rotuloDoItem} para baixo`}
          aria-describedby={idDoAnuncio}
          className={ESTILO}
        >
          <Icone de={Descer} tamanho="acao" />
        </button>
      </Dica>

      {/*
        Uma região por controle, e isso não gera ruído: só um par de botões é
        acionado por vez, então só uma região fala.
      */}
      <span id={idDoAnuncio} role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </span>
    </div>
  );
}

const ESTILO = cn(
  'alvo-de-toque grid size-8 place-items-center rounded-controle border border-line bg-paper text-muted',
  'transition-colors duration-(--movimento-rapido) ease-out',
  'hover:enabled:border-line-strong hover:enabled:text-ink',
  // Desabilitado é recuado, não invisível: some a afordância, fica a pista de
  // que existe um limite ali.
  'disabled:cursor-not-allowed disabled:opacity-40',
  'foco-visivel',
);
