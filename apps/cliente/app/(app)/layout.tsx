import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { ProvedorDeAvisos, PularParaConteudo } from '@marketize/ui';
import { lerSessao, sessaoBloqueada } from '../_dados/sessao';
import { contextoDoAssistente } from '../_dados/assistente';
import { Assistente } from './_componentes/Assistente';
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
 * **Não há moldura de navegação** (ADR-0016). A `Moldura` dava três coisas que
 * agora moram aqui: o `<main id="conteudo">` com respiro, o alvo do skip link,
 * e a largura máxima do conteúdo. Com a barra lateral de 248px fora, sem o
 * `max-w` o conteúdo esticaria até a janela inteira — e numa tela larga uma
 * grade de três cartões vira uma fileira rasa com o olho atravessando a tela
 * entre o rótulo e o número.
 *
 * O que **não** volta é navegação: acrescentar barra lateral ou de topo aqui é
 * reabrir uma decisão, não resolver uma falta.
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

  // **Ter sessão não é poder entrar.** O selo foi emitido antes do bloqueio e
  // continua válido: assinatura confere, validade não venceu. Quem decide é o
  // banco, e a tela de destino já existe desde a Fase 0 — o que faltava era
  // alguém chamá-la (RF-04).
  if (await sessaoBloqueada(leitura.sessao.userId)) redirect('/bloqueado');

  // O contexto do agente é buscado aqui pela mesma razão que o do menu era:
  // uma vez por sessão de navegação, porque o layout do grupo não remonta ao
  // trocar de rota.
  const CONTEXTO = await contextoDoAssistente();

  return (
    <ProvedorDeAvisos>
      <ProvedorDeAjuda>
        {/* `tabIndex={-1}` no `<main>`: um elemento sem foco programável
            recebe o skip link, mas não recebe o foco. */}
        <PularParaConteudo />

        <main
          id="conteudo"
          tabIndex={-1}
          className="mx-auto min-h-dvh w-full max-w-(--medida-largura-do-app) px-6 py-8 amplo:px-8"
        >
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
        </main>

        {/*
          Fora do `<main>`: o assistente é de toda tela, não conteúdo de
          nenhuma. Dentro dele, o `max-w` da coluna o traria para o meio da
          página em telas largas, e a quina é o ponto inteiro.
        */}
        <Assistente contexto={CONTEXTO} />
      </ProvedorDeAjuda>
    </ProvedorDeAvisos>
  );
}
