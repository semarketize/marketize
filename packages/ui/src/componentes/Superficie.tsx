'use client';

import { useState, type ReactNode } from 'react';
import { cn } from '../cn';
import { ListaDeGrupos, ItemLink, MarcaDaMoldura } from './MenuDeNavegacao';
import { hrefAtivo, type ComponenteDeLink, type GrupoDeMenu, type Superficie } from './menu-tipos';
import { PularParaConteudo } from './PularParaConteudo';

/**
 * A moldura das duas superfícies — docs/design-system.md §6 e
 * fluxo-e-navegacao.md §5 e §12.
 *
 * A diferença entre cliente e gestor é **só a moldura**: sidebar e barra
 * superior. O conteúdo é idêntico nas duas. O motivo está no §6: o operador
 * acessa todas as contas de clientes, e num print, numa tela compartilhada
 * ou numa troca rápida de aba, nunca pode haver dúvida sobre qual ferramenta
 * está na mão. Mesma lógica de ambiente de staging com barra colorida.
 */
export function Moldura({
  superficie,
  grupos,
  caminhoAtual,
  Link,
  rodape,
  children,
}: {
  superficie: Superficie;
  grupos: GrupoDeMenu[];
  caminhoAtual: string;
  Link: ComponenteDeLink;
  rodape?: ReactNode;
  children: ReactNode;
}) {
  const escura = superficie === 'gestor';
  const [gavetaAberta, setGavetaAberta] = useState(false);

  return (
    /*
      `overflow-x-clip` é o guarda contra rolagem horizontal da página inteira.

      Uma tabela larga já rola dentro da própria caixa (`Tabela` tem
      `overflow-x-auto`), mas medindo o gerenciador de anúncios a 390px a
      página **também** rolava: 840px de documento numa janela de 390. O
      recorte da caixa funcionava — 342 visíveis, 827 de conteúdo — e mesmo
      assim o documento crescia.
      
      `clip` e **não** `hidden`, e a diferença decide: `hidden` cria contexto
      de rolagem, e a sidebar aqui é `position: sticky` — dentro de um
      contêiner de rolagem ela pararia de grudar, levando junto o menu e o
      KillSwitch, que o §12 exige sempre visíveis. `clip` recorta sem criar
      esse contexto.
    */
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-mist amplo:flex-row">
      <PularParaConteudo />

      <BarraDoCelular
        superficie={superficie}
        grupos={grupos}
        caminhoAtual={caminhoAtual}
        Link={Link}
        rodape={rodape}
        gavetaAberta={gavetaAberta}
        aoAlternarGaveta={() => setGavetaAberta((aberta) => !aberta)}
        aoNavegar={() => setGavetaAberta(false)}
      />

      {/*
        A sidebar não rola com a página.
        
        Antes ela era um item de flex comum e subia junto com o conteúdo: numa
        tela longa, os cinco itens de menu saíam de vista — e no gestor saía
        junto o KillSwitch, que o §12 do fluxo-e-navegacao.md exige **sempre
        visível**. Quem abre o painel numa emergência não pode precisar rolar
        até o topo para interromper a escrita dos agentes.

        `sticky`, e não `fixed`: fixed tiraria a sidebar do fluxo e obrigaria a
        compensar a largura no `main` à mão. Também não se transformou o
        `main` em contêiner de rolagem próprio (`h-dvh` + `overflow-y-auto`),
        que é a outra saída comum — isso quebraria a rolagem nativa da página:
        restauração de posição ao voltar, âncoras e o recolhimento da barra de
        endereço no celular.

        `self-start` é o detalhe que faz funcionar: como item de flex, a
        sidebar herda `align-items: stretch` e fica com a altura do documento
        inteiro — e um elemento sticky do tamanho do contêiner não tem para
        onde deslizar. Alinhada ao topo e com `h-dvh`, ela passa a ocupar
        exatamente a janela.
      */}
      <nav
        aria-label="Navegação principal"
        className={cn(
          'hidden shrink-0 flex-col px-4 py-6 amplo:flex amplo:w-(--medida-sidebar)',
          // `z-30` junto do sticky, e isto não é enfeite: `position: sticky`
          // **cria contexto de empilhamento por si só**, mesmo sem z-index. Sem
          // o número aqui, o contexto inteiro da sidebar ficava com z-index
          // automático e era pintado antes do `<main>`, que vem depois no DOM —
          // então qualquer card `relative` do conteúdo passava por cima, e um
          // popover aberto no rodapé aparecia recortado pelos cartões de
          // campanha. Medido: 52 pontos do painel cobertos antes, zero depois.
          //
          // O z-index de dentro da sidebar não resolvia isso de jeito nenhum:
          // preso ao contexto dela, ele só ordena irmãos, nunca a sidebar
          // contra o conteúdo.
          'amplo:sticky amplo:top-0 amplo:z-30 amplo:h-dvh amplo:self-start',
          escura ? 'bg-shell-dark text-paper' : 'border-r border-line bg-paper',
        )}
      >
        {/*
          Maior do que na barra do celular, de propósito. A sidebar é a única
          superfície onde a marca fica visível o tempo todo durante o uso, e
          tem largura sobrando; a barra do celular divide a linha com o botão
          de menu já em 360px.

          `mb-8` (32px) em vez do `gap-6` (24px) uniforme que o `<nav>` usava
          antes: pedido explícito de um respiro maior entre a marca e o
          primeiro item do que entre os próprios itens do menu — a marca
          precisa ler como cabeçalho da sidebar, não como mais um item da
          lista. O `gap-6` que sobrava para lista→rodapé virou `mb-6` na faixa
          rolável, para não mudar o que não foi pedido.
        */}
        <MarcaDaMoldura superficie={superficie} altura={30} className="mb-8" />

        {/*
          Só esta faixa rola, e só quando a janela é baixa demais para os itens
          — com quatro ou seis, praticamente nunca. A marca fica presa em cima
          e o rodapé embaixo, que é o que garante o KillSwitch sempre
          alcançável.

          `min-h-0` é obrigatório: em coluna flex o tamanho mínimo padrão é o
          do conteúdo, então sem isso a faixa cresceria em vez de rolar e
          empurraria o rodapé para fora da janela. `overscroll-contain` impede
          que a rolagem dela continue na página ao chegar no fim.
        */}
        <div className="mb-6 min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <ListaDeGrupos grupos={grupos} caminhoAtual={caminhoAtual} Link={Link} escura={escura} />
        </div>

        {rodape}
      </nav>

      {/* `tabIndex={-1}` para que o skip link consiga mover o foco para cá:
          um elemento sem foco programável recebe o link, mas não o foco. */}
      <main id="conteudo" tabIndex={-1} className="min-w-0 flex-1 px-6 py-8 amplo:px-8">
        {children}
      </main>
    </div>
  );
}

/**
 * Abaixo do breakpoint a moldura colapsa de duas formas, e quem decide qual é
 * o **número de grupos**, não a superfície (fluxo-e-navegacao.md §12).
 *
 * Um grupo só vira fileira horizontal: os itens cabem e não há título a
 * perder. Dois ou mais viram gaveta, porque a fileira achata os grupos num
 * amontoado — os títulos somem, que é justamente o mapa que fez a lista ser
 * dividida, e a fileira ou estoura em rolagem lateral (onde se erra o alvo)
 * ou ocupa meia tela de itens antes do conteúdo começar.
 *
 * O §12 escrevia esta regra como "cliente é fileira, gestor é gaveta", porque
 * na época o cliente tinha cinco itens num grupo só. O argumento que o
 * documento dá para a gaveta do gestor é sobre grupos, não sobre quem está
 * olhando — então quando o cliente ganhou o grupo "Marketize Tools", ele
 * passou a cair no mesmo caso.
 */
function BarraDoCelular({
  superficie,
  grupos,
  caminhoAtual,
  Link,
  rodape,
  gavetaAberta,
  aoAlternarGaveta,
  aoNavegar,
}: {
  superficie: Superficie;
  grupos: GrupoDeMenu[];
  caminhoAtual: string;
  Link: ComponenteDeLink;
  rodape?: ReactNode;
  gavetaAberta: boolean;
  aoAlternarGaveta: () => void;
  aoNavegar: () => void;
}) {
  // Mesma regra da sidebar: o href mais específico entre os que casam.
  const ativo = hrefAtivo(grupos, caminhoAtual);

  const escura = superficie === 'gestor';
  const usaGaveta = grupos.length > 1;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 px-4 py-3 amplo:hidden',
        escura ? 'bg-shell-dark' : 'border-b border-line bg-paper',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <MarcaDaMoldura superficie={superficie} />

        {usaGaveta ? (
          <button
            type="button"
            onClick={aoAlternarGaveta}
            aria-expanded={gavetaAberta}
            aria-controls="gaveta-de-navegacao"
            className={cn(
              'alvo-de-toque rounded-controle px-3 py-2 text-apoio foco-visivel',
              escura ? 'text-paper' : 'text-ink hover:bg-mist',
            )}
          >
            {gavetaAberta ? 'Fechar menu' : 'Menu'}
          </button>
        ) : null}
      </div>

      {usaGaveta ? (
        <>
          {/*
            O KillSwitch fica FORA da gaveta, sempre visível (§12). Quem abre
            o painel gestor no celular está numa emergência, e enterrar o
            controle de emergência atrás de um toque a mais é o erro exato a
            não cometer. Vale só para o gestor: o rodapé do cliente é o card
            de usuário, que não tem urgência nenhuma.
          */}
          {escura ? rodape : null}

          <nav id="gaveta-de-navegacao" aria-label="Navegação principal" hidden={!gavetaAberta}>
            <ListaDeGrupos
              grupos={grupos}
              caminhoAtual={caminhoAtual}
              Link={Link}
              escura={escura}
              aoNavegar={aoNavegar}
            />

            {/*
              O rodapé do cliente entra **dentro** da gaveta, e o do gestor
              não. Não é assimetria por descuido: o do gestor é o KillSwitch,
              que o §12 exige sempre visível; o do cliente é notificações e o
              card de conta, que não têm urgência nenhuma e só seriam ruído
              permanente ocupando a barra do celular. Sem isto eles
              simplesmente não existiriam abaixo do breakpoint.
            */}
            {!escura && rodape !== undefined ? <div className="mt-4">{rodape}</div> : null}
          </nav>
        </>
      ) : (
        <nav aria-label="Navegação principal" className="-mx-1">
          {/*
            Quebra de linha, não rolagem lateral.

            O §12 assumia que os itens cabiam numa fileira; medido a 390px, a
            fileira pedia 498px e o contêiner tem 366 — dois itens ficavam
            escondidos, e a barra de rolagem cobria os visíveis. O próprio
            documento rejeita a rolagem lateral no gestor porque "é onde se
            erra o alvo"; o argumento vale igual aqui.

            Este ramo só roda com um grupo — daí não haver título a exibir.
          */}
          <div className="flex flex-wrap gap-1 px-1">
            {grupos.flatMap((grupo) =>
              grupo.itens.map((item) => (
                <ItemLink
                  key={item.href}
                  item={item}
                  ativo={item.href === ativo}
                  escura={escura}
                  Link={Link}
                  {...(aoNavegar !== undefined ? { aoNavegar } : {})}
                />
              )),
            )}
          </div>
        </nav>
      )}
    </div>
  );
}

export function CabecalhoDePagina({
  titulo,
  descricao,
  acao,
}: {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
}) {
  return (
    // Sem margem externa: espaçamento é decisão de quem compõe a página, e a
    // margem embutida somava com o `gap` do contêiner — 80px de vão morto sob
    // o título, encontrado na revisão visual.
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex max-w-[65ch] flex-col gap-2">
        <h1 className="text-titulo-de-pagina font-semibold text-ink">{titulo}</h1>
        {descricao !== undefined ? <p className="text-corpo text-muted">{descricao}</p> : null}
      </div>
      {acao}
    </header>
  );
}
