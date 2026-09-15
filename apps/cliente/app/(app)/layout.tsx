import { Suspense, type ReactNode } from 'react';
import { Menu } from './Menu';
import { BarraDeDesenvolvimento } from '../_dev/AlternadorDeEstado';

export default function LayoutDoApp({ children }: { children: ReactNode }) {
  return (
    <Menu>
      {/*
        `Suspense` porque o alternador lê a URL com `useSearchParams`, e sem a
        fronteira o Next é obrigado a renderizar a árvore inteira sob demanda —
        o que tiraria do estático páginas que não dependem da query.
      */}
      <Suspense fallback={null}>
        <BarraDeDesenvolvimento />
      </Suspense>
      {children}
    </Menu>
  );
}
