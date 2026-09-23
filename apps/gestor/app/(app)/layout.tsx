import { Suspense, type ReactNode } from 'react';
import { ProvedorDeAvisos } from '@marketize/ui';
import { Menu } from './Menu';
import { BarraDeDesenvolvimento } from '../_dev/AlternadorDeEstado';

export default function LayoutDoApp({ children }: { children: ReactNode }) {
  return (
    <Menu>
      {/*
        A pilha de avisos envolve o conteúdo: o editor de cursos confirma cada
        salvamento por toast, e é o §4 pedindo continuidade de verbo —
        "Publicar" precisa terminar em "Publicado" em algum lugar.
      */}
      <ProvedorDeAvisos>
        {/*
          `Suspense` porque o alternador lê a URL com `useSearchParams`, e sem
          a fronteira o Next é obrigado a renderizar a árvore inteira sob
          demanda.
        */}
        <Suspense fallback={null}>
          <BarraDeDesenvolvimento />
        </Suspense>

        {children}
      </ProvedorDeAvisos>
    </Menu>
  );
}
