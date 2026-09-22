import { Suspense, type ReactNode } from 'react';
import { Menu } from './Menu';
import { ProvedorDeAjuda } from './PedirAjuda';
import { AvisoDeOffline } from './AvisoDeOffline';
import { BarraDeDesenvolvimento } from '../_dev/AlternadorDeEstado';

export default function LayoutDoApp({ children }: { children: ReactNode }) {
  return (
    <Menu>
      {/*
        `Suspense` porque o alternador lê a URL com `useSearchParams`, e sem a
        fronteira o Next é obrigado a renderizar a árvore inteira sob demanda —
        o que tiraria do estático páginas que não dependem da query.
      */}
      {/*
        O provedor envolve os filhos, e não fica ao lado deles: quase toda
        tela que oferece "avise a equipe" é componente de servidor, e o que
        ela pode renderizar é o `EloDeAjuda` — que é cliente e precisa
        alcançar o contexto daqui. Ele também monta o botão flutuante e o
        modal.

        Dentro da `Moldura` de propósito: some junto quando a pessoa cai numa
        tela pública (`/entrar`, `/termos`), onde ainda não há equipe para
        acionar.
      */}
      <ProvedorDeAjuda>
        {/*
          Antes de tudo, inclusive da barra de desenvolvimento: quando a faixa
          aparece, ela precisa ser a primeira coisa no topo da área de
          conteúdo, e `sticky top-0` só gruda no topo do que vem depois dela.
        */}
        <AvisoDeOffline />

        <Suspense fallback={null}>
          <BarraDeDesenvolvimento />
        </Suspense>
        {children}
      </ProvedorDeAjuda>
    </Menu>
  );
}
