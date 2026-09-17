'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Avatar, Icone, Moldura, type GrupoDeMenu } from '@marketize/ui';
import {
  AnaliseDeConcorrentes,
  Aprender,
  Avancar,
  GeradorDeImagens,
  GeradorDeVideos,
  GerenciadorDeAnuncios,
  Gerenciagram,
  Inicio,
  Negocio,
  Projetos,
} from '@marketize/ui/icones';
import { CONTA_DEMO } from '@marketize/fixtures';

/**
 * fluxo-e-navegacao.md §5.1 — quatro itens sem categoria, mais grupos
 * nomeados abaixo deles.
 *
 * Revisão de 15/09/2026: eram cinco itens num grupo só. Direção do produto —
 * registrada aqui e ainda não propagada para o resto dos documentos, que
 * precisam seguir.
 *
 * **Por que os quatro primeiros não têm título de grupo.** São o que a pessoa
 * usa todo dia; um rótulo de categoria em cima deles só empurraria o primeiro
 * item para baixo e faria o olho ler um cabeçalho antes de chegar ao que
 * importa. Categoria serve para quando a lista cresce a ponto de precisar de
 * mapa — que é o caso do que vem depois.
 *
 * **Solicitações saiu do menu principal.** A rota `/solicitacoes` continua
 * existindo, mas deixa de ser item de primeiro nível: o histórico de pedidos
 * vai morar nas configurações do negócio (ainda não construído). O motivo é
 * a mudança de fluxo que vem depois desta: "nova solicitação" a partir de
 * Início deixa de abrir um formulário e passa a criar um projeto — e aí
 * Solicitações como conceito de menu perde razão de existir.
 *
 * **Campanhas virou Projetos.** Não é só rótulo: é uma biblioteca — tudo que
 * o negócio já criou, não só o que está no ar. A rota ainda é `/campanhas`
 * porque a reestruturação de conteúdo é passo futuro; por ora só o item do
 * menu muda de nome e de ícone.
 *
 * **Meu negócio muda de sentido, ainda não de conteúdo.** Passa a ser o
 * "universo do negócio" — marca, produtos, site: o que o cliente adiciona
 * sobre o próprio negócio. Isso é diferente de configurações (que vira algo
 * como um perfil, incluindo o histórico de solicitações). A tela de
 * `/negocio` continua a mesma por ora; a divisão de conteúdo é discussão
 * futura, registrada aqui para não se perder.
 *
 * A ordem permanece por posição serial: **Início** abre porque é onde mora a
 * ação pendente; **Aprender** fecha porque é retenção e nunca pode competir
 * com o caminho do dinheiro; o meio segue a ordem em que a atenção do dono
 * de negócio cai.
 *
 * Quatro itens dispensam cabeçalho de grupo, como cinco dispensavam.
 *
 * Nenhum item leva contador agora — Solicitações era o único que levava, e
 * saiu do menu. Se Projetos precisar de um sinal de "coisa esperando",
 * decide-se quando o histórico for redesenhado.
 */
const GRUPOS: GrupoDeMenu[] = [
  {
    // Sem título: é o que a pessoa usa todo dia, e quatro itens se leem de uma
    // vez. Um rótulo aqui só empurraria o primeiro item para baixo.
    itens: [
      { rotulo: 'Início', href: '/', icone: Inicio },
      { rotulo: 'Projetos', href: '/campanhas', icone: Projetos },
      { rotulo: 'Meu negócio', href: '/negocio', icone: Negocio },
      { rotulo: 'Aprender', href: '/aprender', icone: Aprender },
    ],
  },
  {
    titulo: 'Marketize Tools',
    // As cinco ainda não existem. Aparecem mesmo assim porque o menu também é
    // onde se anuncia o que vem — mas nenhuma é link: `emBreve` tira o clique,
    // tira o Tab e escreve "Em breve" ao lado. O §5.1 avisa que item de menu
    // morto ensina a pessoa a ignorar o menu, e um link que abre 404 é
    // exatamente isso.
    //
    // O `href` de cada uma é o destino planejado, não uma rota existente: no
    // dia em que a tela nascer, tira-se `emBreve` e o item já sabe para onde ir.
    itens: [
      {
        rotulo: 'Gerador de imagens',
        href: '/ferramentas/imagens',
        icone: GeradorDeImagens,
        emBreve: true,
      },
      {
        rotulo: 'Gerador de vídeos',
        href: '/ferramentas/videos',
        icone: GeradorDeVideos,
        emBreve: true,
      },
      {
        rotulo: 'Análise de concorrentes',
        href: '/ferramentas/concorrentes',
        icone: AnaliseDeConcorrentes,
        emBreve: true,
      },
      {
        rotulo: 'Gerenciagram',
        href: '/ferramentas/gerenciagram',
        icone: Gerenciagram,
        emBreve: true,
      },
      {
        rotulo: 'Gerenciador de anúncios',
        href: '/ferramentas/anuncios',
        icone: GerenciadorDeAnuncios,
        emBreve: true,
      },
    ],
  },
];

export function Menu({ children }: { children: ReactNode }) {
  const caminho = usePathname();

  return (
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
      rodape={<CardDeUsuario />}
    >
      {children}
    </Moldura>
  );
}

/**
 * §5.1 — conta, perfil e sair moram no card de usuário do rodapé, não no menu.
 *
 * É um link, não uma `<div>` com aparência de link: ele leva a algum lugar, e
 * a seta à direita promete isso. O realce no hover é borda, não sombra — card
 * não tem sombra (§1.7), então o que muda é o peso do limite.
 */
function CardDeUsuario() {
  return (
    <Link
      href="/negocio"
      className="group flex items-center gap-3 rounded-container border border-line p-3 transition-colors duration-(--movimento-rapido) ease-out hover:border-line-strong hover:bg-mist foco-visivel"
    >
      <Avatar nome={CONTA_DEMO.nome} tamanho="md" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-apoio font-medium text-ink">{CONTA_DEMO.nome}</p>
        <p className="truncate text-micro text-muted">{CONTA_DEMO.segmento}</p>
      </div>

      <Icone
        de={Avancar}
        tamanho="acao"
        className="text-muted transition-transform duration-(--movimento-rapido) ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}
