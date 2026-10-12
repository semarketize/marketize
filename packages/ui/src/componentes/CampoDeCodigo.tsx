'use client';

import { useId, useState } from 'react';
import { cn } from '../cn';

/**
 * O código de seis números, desenhado como seis caixinhas — e **um campo só**
 * por baixo (ADR-0015 §2).
 *
 * Seis `<input>` quebram o colar, o preenchimento automático do celular
 * (`one-time-code`) e o leitor de tela. Aqui o campo de verdade cobre as seis
 * caixas, invisível; as caixas só desenham o que ele tem. A pessoa toca em
 * qualquer lugar, o teclado numérico abre, e colar "123 456" funciona.
 */
export function CampoDeCodigo({
  valor,
  aoMudar,
  rotulo,
  erro,
  autoFocus = true,
}: {
  valor: string;
  aoMudar: (valor: string) => void;
  /** Para o leitor de tela. As caixas não têm texto próprio. */
  rotulo: string;
  erro?: string | undefined;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [focado, setFocado] = useState(autoFocus);
  const digitos = valor.split('');

  return (
    <div className="flex flex-col gap-3">
      <div className={cn('relative', erro !== undefined && 'animacao-tremer')}>
        <input
          id={id}
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value.replace(/\D/g, '').slice(0, 6))}
          onFocus={() => setFocado(true)}
          onBlur={() => setFocado(false)}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="one-time-code"
          maxLength={6}
          aria-label={rotulo}
          aria-invalid={erro !== undefined}
          aria-describedby={erro !== undefined ? `${id}-erro` : undefined}
          autoFocus={autoFocus}
          className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
        />
        <div className="grid grid-cols-6 gap-2" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => {
            const digito = digitos[i];
            const atual = focado && i === Math.min(digitos.length, 5);
            return (
              <span
                key={i}
                className={cn(
                  'flex aspect-[4/5] items-center justify-center rounded-controle border bg-paper text-[28px] font-semibold text-ink tabular-nums transition-colors duration-(--movimento-rapido) ease-out',
                  erro !== undefined
                    ? 'border-rejeitado'
                    : atual
                      ? 'border-signal-600 ring-2 ring-signal-200'
                      : digito !== undefined
                        ? 'border-line-strong'
                        : 'border-line',
                )}
              >
                {digito !== undefined ? (
                  <span key={`${String(i)}-${digito}`} className="animacao-digito">
                    {digito}
                  </span>
                ) : atual ? (
                  <span className="animacao-cursor h-7 w-0.5 rounded-full bg-signal-600" />
                ) : null}
              </span>
            );
          })}
        </div>
      </div>
      {erro !== undefined ? (
        <p id={`${id}-erro`} className="text-apoio text-rejeitado" role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
