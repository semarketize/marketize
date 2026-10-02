import { Suspense, type ReactNode } from 'react';
import { ProvedorDeAvisos } from '@marketize/ui';
import { Menu } from './_componentes/Menu';
import { ProvedorDeAjuda } from './_componentes/PedirAjuda';
import { AvisoDeOffline } from './_componentes/AvisoDeOffline';
import { BarraDeDesenvolvimento } from '../_dev/AlternadorDeEstado';

/**
 * A casca do app logado, e a ordem dos provedores não é arbitrária.
 *
 * **`ProvedorDeAvisos` por fora de tudo.** Ele monta a pilha de toasts, e
 * qualquer coisa que confirme um desfecho precisa alcançá-la — inclusive o
 * modal de pedido de ajuda, que é o provedor de dentro.
 *
 * **`ProvedorDeAjuda` envolvendo os filhos, e não ao lado deles.** Quase toda
 * tela que oferece "avise a equipe" é componente de servidor: as telas de
 * erro, `EmBreve`, o rodapé de Início. Elas não seguram estado nem abrem
 * modal; o que podem é renderizar `EloDeAjuda`, que é cliente e precisa
 * alcançar o contexto. Ele também monta o botão flutuante do canto.
 *
 * **Os dois envolvem a `Moldura`, não o contrário** — e isso mudou quando
 * "Falar com suporte" foi para o rodapé da sidebar. O rodapé é renderizado
 * pelo `Menu`, então enquanto os provedores eram filhos dele o rodapé não
 * alcançava o contexto: um botão de ajuda ali não teria como abrir o modal.
 *
 * A propriedade que a ordem antiga protegia continua valendo, e ela nunca
 * dependeu do aninhamento: este é o layout do grupo `(app)`, e tela pública
 * (`/entrar`, `/termos`) está em outro grupo — não recebe nenhum dos dois de
 * qualquer jeito.
 */
export default function LayoutDoApp({ children }: { children: ReactNode }) {
  return (
    <ProvedorDeAvisos>
      <ProvedorDeAjuda>
        <Menu>
          {/*
            Antes de tudo, inclusive da barra de desenvolvimento: quando a
            faixa de offline aparece, ela precisa ser a primeira coisa no topo
            da área de conteúdo, e `sticky top-0` só gruda no topo do que vem
            depois dela.
          */}
          <AvisoDeOffline />

          {/*
            `Suspense` porque o alternador lê a URL com `useSearchParams`, e
            sem a fronteira o Next é obrigado a renderizar a árvore inteira
            sob demanda — o que tiraria do estático páginas que não dependem
            da query.
          */}
          <Suspense fallback={null}>
            <BarraDeDesenvolvimento />
          </Suspense>

          {children}
        </Menu>
      </ProvedorDeAjuda>
    </ProvedorDeAvisos>
  );
}
