import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { ProvedorDeAvisos } from '@marketize/ui';
import { lerSessao } from '../_dados/sessao';
import { conta, perfil } from '../_dados/negocio';
import { notificacoes } from '../_dados/notificacoes';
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
 *
 * **O portão da sessão mora aqui, no layout do grupo.** Uma verificação por
 * página seria uma verificação a esquecer: a rota nova de amanhã nasceria
 * aberta, e ninguém descobriria até alguém abrir o endereço direto. No layout,
 * toda rota de `(app)` nasce fechada.
 *
 * Quem não tem sessão vai para `/entrar`, e não para um 403: dizer "proibido"
 * a quem só precisa entrar é transformar um passo em parede.
 */
export default async function LayoutDoApp({ children }: { children: ReactNode }) {
  const leitura = await lerSessao();

  // Quem tinha sessão e caiu vai para a tela que explica o que aconteceu (§10);
  // quem nunca entrou vai direto para a entrada. Dizer "sua sessão expirou" a
  // quem nunca teve uma é confundir, e mandar quem caiu para um formulário sem
  // explicação é fazer a pessoa achar que perdeu o que estava fazendo.
  if (leitura.estado === 'expirada') redirect('/sessao-expirada');
  if (leitura.estado === 'ausente') redirect('/entrar');

  // O menu é cliente — ele guarda o estado das notificações lidas e lê o
  // caminho atual — então quem busca é o layout. Buscar aqui tem um segundo
  // efeito: é uma vez por sessão de navegação, porque o layout do grupo não
  // remonta ao trocar de rota.
  const [PESSOA, NEGOCIO, AVISOS] = await Promise.all([perfil(), conta(), notificacoes()]);

  return (
    <ProvedorDeAvisos>
      <ProvedorDeAjuda>
        <Menu perfil={PESSOA} negocio={NEGOCIO.nome} notificacoesIniciais={AVISOS}>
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
