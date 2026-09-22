'use client';

import { useId, useState, type ReactNode } from 'react';
import { cn } from '../cn';

/**
 * Tooltip — docs/design-system.md §1.9 e §7.
 *
 * **A regra que ela fecha.** O §1.9 exige que botão só-ícone tenha
 * `aria-label` **e** dica visível. Até aqui o produto cumpria metade: todo
 * botão de ícone tinha rótulo acessível, e nenhum tinha dica. Quem enxerga e
 * não reconhece o glifo — que é a maioria das pessoas diante de um ícone que
 * não seja lixeira ou lupa — ficava sem saída.
 *
 * **Não é `title`.** O tooltip nativo demora cerca de um segundo para
 * aparecer, some sozinho, não responde a teclado e não é estilizável. Ele
 * existe para quem programa, não para quem usa.
 *
 * **Não é `Popover`.** Dica não recebe foco, não prende foco e não fecha por
 * clique fora — ela aparece e some conforme a atenção passa. Usar `<dialog>`
 * aqui traria maquinaria que atrapalha: um painel focável no caminho da
 * tabulação entre dois botões de ação.
 *
 * **O texto nunca carrega informação nova.** Isto é limite, não preguiça: a
 * dica não aparece em toque, então tudo que só existe nela some no celular.
 * Ela repete em palavras o que o ícone desenha — e se houver algo a explicar
 * além disso, o lugar é o texto de apoio do campo, não aqui.
 */
export function Dica({
  texto,
  children,
  lado = 'cima',
  className,
}: {
  /**
   * O que o controle faz, em duas ou três palavras. Mesmo texto do
   * `aria-label` do gatilho — é a mesma informação, para sentidos diferentes.
   */
  texto: string;
  /** O gatilho. Precisa ser focável, ou a dica nunca aparece por teclado. */
  children: ReactNode;
  lado?: 'cima' | 'baixo';
  className?: string;
}) {
  const [visivel, setVisivel] = useState(false);
  const id = useId();

  return (
    <span
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setVisivel(true)}
      onMouseLeave={() => setVisivel(false)}
      // Foco e desfoque, não só o mouse: é o que faz a dica existir para quem
      // navega por teclado, e é metade do motivo de ela substituir o `title`.
      onFocus={() => setVisivel(true)}
      onBlur={() => setVisivel(false)}
      // Esc fecha uma dica presa — a WCAG 1.4.13 exige que conteúdo que
      // aparece no hover possa ser dispensado sem mover o ponteiro.
      onKeyDown={(evento) => {
        if (evento.key === 'Escape') setVisivel(false);
      }}
    >
      {/*
        `aria-describedby` no gatilho seria o ideal, mas exigiria clonar o
        filho e impor que ele aceite a prop. Em vez disso a dica é
        `aria-hidden`: o nome acessível já vem do `aria-label` do gatilho, e
        anunciar as duas coisas faria o leitor de tela repetir a mesma frase
        duas vezes seguidas.
      */}
      {children}

      <span
        id={id}
        aria-hidden
        className={cn(
          'pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 whitespace-nowrap',
          'rounded-controle bg-ink px-2.5 py-1.5 text-micro text-paper shadow-dropdown',
          'transition-opacity duration-(--movimento-rapido) ease-out',
          lado === 'cima' ? 'bottom-full mb-2' : 'top-full mt-2',
          visivel ? 'opacity-100' : 'opacity-0',
        )}
      >
        {texto}
      </span>
    </span>
  );
}
