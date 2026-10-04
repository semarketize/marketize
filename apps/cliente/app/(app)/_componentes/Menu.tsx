'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Avatar, Icone, Moldura, type GrupoDeMenu } from '@marketize/ui';
import { Aprender, Avancar, GerenciadorDeAnuncios, Inicio } from '@marketize/ui/icones';
import { type Notificacao, type Perfil } from '@marketize/core/dominio';
import { PainelDeNotificacoes } from './PainelDeNotificacoes';
import { AjudaNoRodape } from './PedirAjuda';
import { LeitorDeNotificacao } from './LeitorDeNotificacao';

/**
 * fluxo-e-navegacao.md §5.1 — três itens sem categoria, mais grupos
 * nomeados abaixo deles.
 *
 * Revisão de 15/09/2026: eram cinco itens num grupo só. Direção do produto —
 * registrada aqui e ainda não propagada para o resto dos documentos, que
 * precisam seguir.
 *
 * **Por que os três primeiros não têm título de grupo.** São o que a pessoa
 * usa todo dia; um rótulo de categoria em cima deles só empurraria o primeiro
 * item para baixo e faria o olho ler um cabeçalho antes de chegar ao que
 * importa. Categoria serve para quando a lista cresce a ponto de precisar de
 * mapa — que é o caso do que vem depois.
 *
 * **Solicitações deixou de ser rota de primeiro nível e depois deixou de ser
 * rota.** O histórico mora em `/configuracoes/solicitacoes`; abrir um pedido
 * é o modal do botão de ajuda, alcançável de qualquer tela — `/solicitacoes`
 * e `/solicitacoes/nova` foram apagadas em 22/09/2026. O motivo da saída do
 * menu foi a mudança de fluxo que veio junto: "nova solicitação" em Início
 * virou "criar novo", que abre um projeto.
 *
 * **Projetos e Marketize Tools saíram** (02/10/2026, ADR-0013). O produto é o
 * agente no WhatsApp, e o painel é apoio: o que fica aqui é o que o agente
 * precisa apontar. `/projetos` nunca teve requisito no PRD — nasceu durante a
 * construção do front — e as cinco ferramentas eram telas de "em breve" de
 * funcionalidades que o MVP não entrega. O Gerenciador de anúncios sobreviveu
 * ao grupo e subiu para o primeiro nível, que é onde o caminho do dinheiro
 * deve estar.
 *
 * **Meu negócio saiu do menu** (22/09/2026) e virou `/configuracoes/negocio`.
 *
 * O conteúdo continua o mesmo — produtos, serviços, site, logo e tom de voz,
 * o que os agentes leem antes de propor qualquer anúncio. O que mudou é o
 * endereço: tudo que a pessoa *administra* passa a morar sob um teto só, em
 * vez de ficar dividido entre um item de menu e um item de rodapé que
 * levavam a lugares parecidos.
 *
 * Fica registrado que a alternativa considerada era mantê-lo no menu, por
 * frequência de uso: cardápio e preço mudam quando o negócio muda, não
 * quando alguém vai ajustar uma configuração. Decisão do produto foi reunir,
 * e o custo a vigiar é esse — se o cadastro começar a ficar desatualizado, é
 * aqui que se mexe primeiro.
 *
 * Sobra um menu de três: **Início**, **Gerenciador de anúncios**, **Aprender**.
 *
 * A ordem permanece por posição serial: **Início** abre porque é onde mora a
 * ação pendente; **Aprender** fecha porque é retenção e nunca pode competir
 * com o caminho do dinheiro; e o meio agora é literalmente o caminho do
 * dinheiro.
 *
 * Três itens dispensam cabeçalho de grupo, como quatro e cinco dispensavam —
 * e com um grupo só, "Marketize Tools" virava um título para um item.
 *
 * Nenhum item da lista leva contador — Solicitações era o único que levava, e
 * saiu do menu. O sino de notificações no rodapé (`PainelDeNotificacoes`) tem
 * o seu próprio, porque ali a espera de fato existe (§4: contador só onde algo
 * fica esperando pela pessoa).
 */
const GRUPOS: GrupoDeMenu[] = [
  {
    // Sem título: é o que a pessoa usa todo dia, e três itens se leem de uma
    // vez. Um rótulo aqui só empurraria o primeiro item para baixo.
    itens: [
      { rotulo: 'Início', href: '/', icone: Inicio },
      { rotulo: 'Gerenciador de anúncios', href: '/anuncios', icone: GerenciadorDeAnuncios },
      { rotulo: 'Aprender', href: '/aprender', icone: Aprender },
    ],
  },
];

export function Menu({
  children,
  perfil,
  negocio,
  notificacoesIniciais,
}: {
  children: ReactNode;
  perfil: Perfil;
  /** O nome do negócio — é ele que responde "em qual conta eu estou". */
  negocio: string;
  notificacoesIniciais: Notificacao[];
}) {
  const caminho = usePathname();

  // Mora aqui, e não dentro de `PainelDeNotificacoes`, porque `Moldura`
  // renderiza `rodape` duas vezes — sidebar do desktop e gaveta do celular —
  // e cada ocorrência de um componente é uma instância própria do React, com
  // seu próprio estado. `Menu` só existe uma vez, então é o único lugar onde
  // "notificações lidas" pode morar sem as duas cópias visuais divergirem.
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>(notificacoesIniciais);
  // A leitura mora aqui pelo mesmo motivo que a lista: `rodape` é renderizado
  // duas vezes, e um modal por instância significaria dois modais no DOM
  // disputando quem abre.
  const [lendo, setLendo] = useState<Notificacao | null>(null);

  function marcarComoLida(id: string): void {
    setNotificacoes((atual) =>
      atual.map((notificacao) =>
        notificacao.id === id ? { ...notificacao, lida: true } : notificacao,
      ),
    );
  }

  // Abrir para ler **é** ter lido: exigir os dois cliques deixaria o contador
  // mentindo sobre o que a pessoa já viu.
  function abrirNotificacao(notificacao: Notificacao): void {
    marcarComoLida(notificacao.id);
    setLendo(notificacao);
  }

  return (
    <>
      <Moldura
        superficie="cliente"
        grupos={GRUPOS}
        caminhoAtual={caminho}
        Link={({ href, className, onClick, 'aria-current': paginaAtual, children: filhos }) => (
          // `exactOptionalPropertyTypes` recusa `onClick={undefined}`: o spread
          // condicional omite a prop em vez de passá-la vazia.
          <Link
            href={href}
            className={className}
            {...(paginaAtual ? { 'aria-current': paginaAtual } : {})}
            {...(onClick ? { onClick } : {})}
          >
            {filhos}
          </Link>
        )}
        rodape={
          <div className="flex flex-col gap-2">
            {/*
              Ajuda antes das notificações: quem vem aqui procurando socorro
              está travado, e o §5.1 dá a primeira posição ao que tem urgência.
              O sino é consulta de passagem.
            */}
            <AjudaNoRodape />

            <PainelDeNotificacoes
              notificacoes={notificacoes}
              aoAbrir={abrirNotificacao}
              aoMarcarComoLida={marcarComoLida}
            />
            <CardDeUsuario perfil={perfil} negocio={negocio} />
          </div>
        }
      >
        {children}
      </Moldura>

      <LeitorDeNotificacao notificacao={lendo} aoFechar={() => setLendo(null)} />
    </>
  );
}

/**
 * §5.1 — conta, perfil e sair moram no card de usuário do rodapé, não no menu.
 *
 * É um link, não uma `<div>` com aparência de link: ele leva a algum lugar, e
 * a seta à direita promete isso. O realce no hover é borda, não sombra — card
 * não tem sombra (§1.7), então o que muda é o peso do limite.
 *
 * **Leva a `/configuracoes`, e é agora a única porta para tudo que a pessoa
 * administra** — dados, senha, avisos, o negócio, os pedidos, as conexões e
 * as cobranças. Antes levava a `/negocio`, que era uma tela sobre o
 * estabelecimento alcançada clicando no próprio nome; desde 22/09/2026 o
 * negócio é uma seção de dentro daqui, e o card deixou de prometer uma coisa
 * e entregar outra.
 */
function CardDeUsuario({ perfil, negocio }: { perfil: Perfil; negocio: string }) {
  return (
    <Link
      href="/configuracoes"
      className="group flex items-center gap-3 rounded-container border border-line p-3 transition-colors duration-(--movimento-rapido) ease-out hover:border-line-strong hover:bg-mist foco-visivel"
    >
      {/*
        A pessoa na primeira linha, o negócio na segunda — e antes era o
        negócio nas duas. O card virou a porta de Configurações, que é sobre
        quem está logado: abrir com o nome do estabelecimento prometeria a
        tela do estabelecimento. O negócio continua visível porque é ele que
        responde "em qual conta eu estou".
      */}
      <Avatar nome={perfil.nome} tamanho="md" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-apoio font-medium text-ink">{perfil.nome}</p>
        <p className="truncate text-micro text-muted">{negocio}</p>
      </div>

      <Icone
        de={Avancar}
        tamanho="acao"
        className="text-muted transition-transform duration-(--movimento-rapido) ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}
