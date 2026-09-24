'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Avatar, Icone, Moldura, type GrupoDeMenu } from '@marketize/ui';
import {
  Aprender,
  Avancar,
  GerenciadorDeAnuncios,
  Inicio,
  Projetos,
} from '@marketize/ui/icones';
import { CONTA_DEMO, NOTIFICACOES, PERFIL_DEMO, type Notificacao } from '@marketize/fixtures';
import { FERRAMENTAS } from './ferramentas/ferramentas';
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
 * **Campanhas virou Projetos, e agora de fato.** Em 17/09/2026 a
 * reestruturação saiu do papel: `/projetos` é a biblioteca do que o negócio
 * criou — cada projeto reunindo seus criativos, anúncios e posts — e as
 * campanhas foram para `/anuncios`, o Gerenciador de anúncios, que deixou de
 * ser "em breve" no mesmo movimento. A separação se paga num caso concreto:
 * existe projeto sem anúncio nenhum, e numa lista de campanhas ele não
 * apareceria.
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
 * Sobra um menu de três: **Início**, **Projetos**, **Aprender**.
 *
 * A ordem permanece por posição serial: **Início** abre porque é onde mora a
 * ação pendente; **Aprender** fecha porque é retenção e nunca pode competir
 * com o caminho do dinheiro; o meio segue a ordem em que a atenção do dono
 * de negócio cai.
 *
 * Três itens dispensam cabeçalho de grupo, como quatro e cinco dispensavam.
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
      { rotulo: 'Projetos', href: '/projetos', icone: Projetos },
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
    itens: [
      // O Gerenciador de anúncios não sai de `FERRAMENTAS` porque aquela lista
      // é só do que ainda não existe. Ele nasceu: tem rota própria e leva às
      // campanhas de verdade, não a uma tela de "em breve".
      { rotulo: 'Gerenciador de anúncios', href: '/anuncios', icone: GerenciadorDeAnuncios },
      ...FERRAMENTAS.map((ferramenta) => ({
        rotulo: ferramenta.nome,
        href: `/ferramentas/${ferramenta.slug}`,
        icone: ferramenta.icone,
      })),
    ],
  },
];

export function Menu({ children }: { children: ReactNode }) {
  const caminho = usePathname();

  // Mora aqui, e não dentro de `PainelDeNotificacoes`, porque `Moldura`
  // renderiza `rodape` duas vezes — sidebar do desktop e gaveta do celular —
  // e cada ocorrência de um componente é uma instância própria do React, com
  // seu próprio estado. `Menu` só existe uma vez, então é o único lugar onde
  // "notificações lidas" pode morar sem as duas cópias visuais divergirem.
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>(NOTIFICACOES);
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
            <CardDeUsuario />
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
function CardDeUsuario() {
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
      <Avatar nome={PERFIL_DEMO.nome} tamanho="md" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-apoio font-medium text-ink">{PERFIL_DEMO.nome}</p>
        <p className="truncate text-micro text-muted">{CONTA_DEMO.nome}</p>
      </div>

      <Icone
        de={Avancar}
        tamanho="acao"
        className="text-muted transition-transform duration-(--movimento-rapido) ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}
