'use client';

import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Avancar } from '../icones';

export type OpcaoDeSeletor = { valor: string; rotulo: string };

export type PropsDeSeletor = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'children'> & {
  rotulo: string;
  opcoes: OpcaoDeSeletor[];
  apoio?: ReactNode;
  erro?: string | undefined;
  /** Esconde o rótulo visualmente, mantendo-o para o leitor de tela. Só em barra de filtros. */
  rotuloOculto?: boolean;
};

/**
 * Seletor — docs/design-system.md §1.5, raio de campo.
 *
 * `<select>` nativo, e essa é a decisão principal. Um menu construído à mão
 * dá controle total sobre a aparência e custa: navegação por teclado, busca
 * por digitação, o seletor de roda do iOS, e o comportamento que a pessoa já
 * conhece de todo outro site. O §3 (Jakob) fecha a questão — "a inovação fica
 * no conteúdo, nunca na navegação".
 *
 * A seta é desenhada por cima com `appearance-none`, que é o único pedaço de
 * aparência que vale customizar: a seta padrão do sistema destoa da escala de
 * ícones (§1.9) e é a única parte visível do controle em repouso.
 */
export function Seletor({
  rotulo,
  opcoes,
  apoio,
  erro,
  rotuloOculto = false,
  className,
  required,
  ...resto
}: PropsDeSeletor) {
  const id = useId();
  const idApoio = `${id}-apoio`;
  const idErro = `${id}-erro`;

  const descrito = [apoio !== undefined ? idApoio : null, erro !== undefined ? idErro : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cn('flex flex-col gap-2', rotuloOculto && 'gap-0')}>
      <label
        htmlFor={id}
        className={cn('text-apoio font-medium text-ink', rotuloOculto && 'sr-only')}
      >
        {rotulo}
      </label>

      {apoio !== undefined && !rotuloOculto ? (
        <p id={idApoio} className="text-apoio text-muted">
          {apoio}
        </p>
      ) : null}

      <div className="relative">
        <select
          {...resto}
          id={id}
          required={required}
          aria-invalid={erro !== undefined || undefined}
          aria-describedby={descrito === '' ? undefined : descrito}
          className={cn(
            'w-full appearance-none rounded-campo border bg-paper text-ink',
            rotuloOculto ? 'h-8 pl-3 pr-8 text-apoio' : 'h-11 pl-3 pr-10 text-corpo',
            'transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
            'disabled:cursor-not-allowed disabled:bg-mist disabled:text-muted',
            erro !== undefined ? 'border-rejeitado' : 'border-line-strong',
            className,
          )}
        >
          {opcoes.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.rotulo}
            </option>
          ))}
        </select>

        {/* Decorativa: o `<select>` já se anuncia como lista ao leitor de tela. */}
        <Icone
          de={Avancar}
          tamanho="acao"
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-y-1/2 rotate-90 text-muted',
            rotuloOculto ? 'right-2.5' : 'right-3',
          )}
        />
      </div>

      {erro !== undefined ? (
        <p id={idErro} className="text-apoio text-rejeitado">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
