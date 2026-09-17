'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Avatar, Icone, Moldura, type GrupoDeMenu } from '@marketize/ui';
import {
  Aprender,
  Avancar,
  Inicio,
  Negocio,
  Notificacoes as IconeDeNotificacoes,
  Projetos,
} from '@marketize/ui/icones';
import { CONTA_DEMO } from '@marketize/fixtures';
import { FERRAMENTAS } from './ferramentas/ferramentas';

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
    // Montado a partir de `FERRAMENTAS`, que é a mesma lista que a rota
    // resolve: enquanto eram duas, bastava renomear uma ferramenta de um lado
    // para o menu apontar para uma página inexistente.
    //
    // Os itens são links comuns, sem marca de "em breve". Quem clica chega
    // numa tela que explica o que vem e oferece o caminho que já funciona —
    // pedir para a equipe. O §5.1 alerta contra item de menu morto, e morto é
    // o que abre 404: este abre uma tela que responde.
    itens: FERRAMENTAS.map((ferramenta) => ({
      rotulo: ferramenta.nome,
      href: `/ferramentas/${ferramenta.slug}`,
      icone: ferramenta.icone,
    })),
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
      rodape={
        <div className="flex flex-col gap-2">
          <Notificacoes />
          <CardDeUsuario />
        </div>
      }
    >
      {children}
    </Moldura>
  );
}

/**
 * Notificações mora no rodapé, encostado no card de usuário, e não na lista de
 * navegação.
 *
 * Os dois respondem à mesma pergunta — "o que é meu?" — e por isso ficam
 * juntos, longe do que a pessoa veio fazer. Na lista de cima, notificação
 * competiria com Início e Projetos por atenção todos os dias, sendo que só
 * importa quando há algo novo.
 *
 * Ainda não há tela. A RF-43 descreve a notificação de campanha criada
 * sozinha, mas o destino dela é `/campanhas/{id}` — uma central que reúna o
 * histórico não existe, então o item anuncia em vez de prometer, igual às
 * ferramentas.
 */
function Notificacoes() {
  return (
    <Link
      href="/notificacoes"
      className="alvo-de-toque flex items-center gap-2.5 rounded-controle px-3 py-1.5 text-apoio text-ink transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist foco-visivel"
    >
      <Icone de={IconeDeNotificacoes} tamanho="menu" />
      Notificações
    </Link>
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
