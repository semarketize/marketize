'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Avancar, Voltar } from '../icones';

/**
 * Carrossel — docs/design-system.md §1.11.
 *
 * O §12 de fluxo-e-navegacao.md rejeita rolagem lateral **na navegação**, "que
 * é onde se erra o alvo". Em conteúdo o caso é outro: a rolagem é o gesto que
 * a pessoa quer, não o sintoma de algo que não coube. O que separa um do outro
 * é o contrato que este componente cumpre:
 *
 * - a fileira é uma região focável, então quem usa teclado rola com as setas;
 * - os botões existem para quem usa mouse e não tem gesto de rolagem lateral;
 * - eles desabilitam nas pontas, em vez de sumirem — controle que aparece e
 *   some faz a pessoa duvidar do que viu;
 * - **nada crítico vive só aqui dentro.** Um carrossel esconde conteúdo por
 *   definição; o que precisa ser visto vai para uma grade.
 *
 * Sem rotação automática e sem laço. Movimento só como resposta a ação da
 * pessoa (§1.8).
 */
export function Carrossel({
  rotulo,
  children,
  className,
}: {
  /** Nomeia a região para quem chega nela pelo teclado ou pelo leitor de tela. */
  rotulo: string;
  children: ReactNode;
  className?: string;
}) {
  const fileira = useRef<HTMLDivElement>(null);
  const [podeVoltar, setPodeVoltar] = useState(false);
  const [podeAvancar, setPodeAvancar] = useState(false);

  const medir = useCallback(() => {
    const alvo = fileira.current;
    if (alvo === null) return;

    // Um pixel de tolerância: zoom e densidade fracionária deixam restos que
    // manteriam a seta habilitada no fim da fileira.
    const resto = alvo.scrollWidth - alvo.clientWidth - alvo.scrollLeft;
    setPodeVoltar(alvo.scrollLeft > 1);
    setPodeAvancar(resto > 1);
  }, []);

  useEffect(() => {
    const alvo = fileira.current;
    if (alvo === null) return;

    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(alvo);
    return () => observador.disconnect();
  }, [medir]);

  const rolar = (sentido: 1 | -1) => {
    const alvo = fileira.current;
    if (alvo === null) return;

    // Uma "página" menos uma sobra, para o próximo cartão aparecer parcialmente
    // e sinalizar que a fileira continua.
    alvo.scrollBy({ left: sentido * alvo.clientWidth * 0.85, behavior: 'smooth' });
  };

  return (
    <div className={cn('relative flex flex-col gap-3', className)}>
      <div
        ref={fileira}
        onScroll={medir}
        // `tabIndex` porque uma região rolável precisa receber foco para ser
        // rolada pelo teclado. `role="group"` com nome é o que faz o leitor de
        // tela anunciar onde a pessoa entrou.
        tabIndex={0}
        role="group"
        aria-label={rotulo}
        className={cn(
          'fileira-rolavel -mx-1 scroll-px-1 px-1 py-1',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
        )}
      >
        {children}
      </div>

      {podeVoltar || podeAvancar ? (
        <div className="flex justify-end gap-2">
          <SetaDoCarrossel
            sentido="voltar"
            desabilitada={!podeVoltar}
            aoAcionar={() => rolar(-1)}
          />
          <SetaDoCarrossel
            sentido="avancar"
            desabilitada={!podeAvancar}
            aoAcionar={() => rolar(1)}
          />
        </div>
      ) : null}
    </div>
  );
}

function SetaDoCarrossel({
  sentido,
  desabilitada,
  aoAcionar,
}: {
  sentido: 'voltar' | 'avancar';
  desabilitada: boolean;
  aoAcionar: () => void;
}) {
  const voltar = sentido === 'voltar';

  return (
    <button
      type="button"
      onClick={aoAcionar}
      disabled={desabilitada}
      className={cn(
        'alvo-de-toque grid size-8 place-items-center rounded-controle',
        'border border-line-strong bg-paper text-ink',
        'transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist',
        'disabled:border-line disabled:bg-mist disabled:text-muted',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
      )}
    >
      {/*
        Botão sem texto é o caso raro em que o ícone carrega a informação
        sozinho — e por isso leva rótulo (§1.9).
      */}
      <Icone
        de={voltar ? Voltar : Avancar}
        tamanho="acao"
        rotulo={voltar ? 'Ver anteriores' : 'Ver próximos'}
      />
    </button>
  );
}
