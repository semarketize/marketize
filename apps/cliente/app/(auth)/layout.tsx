import type { ReactNode } from 'react';

/**
 * Só o chão. A composição de cada tela mora em `Moldura.tsx`, porque entrar e
 * criar conta têm larguras diferentes de propósito — quem volta não recebe o
 * painel explicativo.
 */
export default function LayoutDeAutenticacao({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-mist">{children}</div>;
}
