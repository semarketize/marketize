import type { ReactNode } from 'react';
import { cn } from '../cn';

export type TomDeAlerta = 'erro' | 'atencao' | 'informacao';

const TOM: Record<TomDeAlerta, { borda: string; ponto: string; rotulo: string }> = {
  erro: { borda: 'border-rejeitado', ponto: 'bg-rejeitado', rotulo: 'Erro' },
  atencao: { borda: 'border-pendente', ponto: 'bg-pendente', rotulo: 'Atenção' },
  informacao: { borda: 'border-signal-600', ponto: 'bg-signal-600', rotulo: 'Informação' },
};

/**
 * "Cor nunca sozinha" (§4, WCAG 1.4.1): o ponto de 6px acompanha o texto, e
 * o rótulo textual do tom vai no leitor de tela. Quem não distingue as cores
 * lê a mesma informação.
 *
 * "Erro é direção" (§4): a mensagem diz o que aconteceu e o que fazer. Este
 * componente não escreve a mensagem — mas o `children` que ele recebe deve.
 */
export function Alerta({
  tom = 'erro',
  children,
  className,
}: {
  tom?: TomDeAlerta;
  children: ReactNode;
  className?: string;
}) {
  const { borda, ponto, rotulo } = TOM[tom];

  return (
    <div
      role={tom === 'erro' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-3 rounded-campo border bg-paper px-4 py-3 text-corpo text-ink',
        borda,
        className,
      )}
    >
      <span aria-hidden className={cn('mt-2 size-1.5 shrink-0 rounded-full', ponto)} />
      <span className="sr-only">{rotulo}:</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
