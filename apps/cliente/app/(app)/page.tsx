import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeAcesso,
  LinhaDeAcesso,
  ListaDeAcessos,
  CartaoDeMidia,
  Carrossel,
  Esqueleto,
  GradeDeCartoes,
  Jornada,
  Medidor,
  SecaoDePagina,
  Selo,
  aparenciaDeBotao,
  elo,
  type PassoDaJornada,
} from '@marketize/ui';
import {
  Aprender,
  Fee,
  GerenciadorDeAnuncios,
  Imagem,
  Metricas,
  Solicitacoes,
} from '@marketize/ui/icones';
import { campanhas, metricasPorPeriodo } from '../_dados/campanhas';
import { conta, perfil } from '../_dados/negocio';
import { notificacoes } from '../_dados/notificacoes';
import { solicitacoes } from '../_dados/solicitacoes';
import { cursosRecentes } from '../_dados/cursos';
import { lerEstado, type PropsDePagina } from '../_dev/estado';
import { EloDeAjuda } from './_componentes/PedirAjuda';
import { BotaoDeRecarregar } from '../_pagina/BotaoDeRecarregar';
import { NumerosDoPainel } from './_pagina/NumerosDoPainel';
import { NovidadesDoPainel } from './_pagina/NovidadesDoPainel';

export const metadata = { title: 'Início · Marketize' };

/**
 * Arquétipo "painel de estado" (fluxo-e-navegacao.md §8). Uma rota, dois modos
 * (ADR-0007 §1): antes da ativação a tela é a tarefa pendente; depois, é o
 * resultado.
 *
 * Job to be done: "Quero saber qual é a única coisa que preciso fazer agora."
 * Por isso, no modo pendente, o título **é** essa coisa — não uma saudação.
 * Saudação ocupa a linha de maior peso da tela para dizer nada.
 */
export default async function Inicio({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <InicioCarregando />;
  if (estado === 'erro') return <InicioComErro />;
  if (estado === 'vazio') return <AntesDaAtivacao />;
  return <DepoisDaAtivacao />;
}

/* ─────────────────────────── Antes da ativação ─────────────────────────── */

const PASSOS: PassoDaJornada[] = [
  {
    rotulo: 'Sobre o negócio',
    estado: 'atual',
    detalhe: (
      <>
        São 8 perguntas, uma por tela, cerca de 3 minutos. É o que os agentes leem para montar sua
        estratégia — sem isso não dá para gerar o plano.
      </>
    ),
    acao: (
      // `items-start` para o botão medir o próprio rótulo, e não a coluna:
      // botão esticado na largura toda perde hierarquia — tudo que é largo
      // parece igualmente importante.
      <div className="flex flex-col items-start gap-3">
        {/*
          Leva ao quiz, não à tela de revisão: quem ainda não respondeu precisa
          de uma pergunta por vez, sem moldura em volta. `/comecar` passou a
          ser o lugar de corrigir depois.
        */}
        <Link
          href="/bem-vindo"
          className={aparenciaDeBotao({ variante: 'primaria', tamanho: 'lg' })}
        >
          Responder as 8 perguntas
        </Link>
      </div>
    ),
  },
  { rotulo: 'Plano estratégico', estado: 'futuro' },
  { rotulo: 'Plano de mídia e taxa', estado: 'futuro' },
  { rotulo: 'Conta de anúncios', estado: 'futuro' },
  { rotulo: 'Campanha no ar', estado: 'futuro' },
];

async function AntesDaAtivacao() {
  return (
    <div className="flex flex-col gap-12">
      <div className="max-w-(--medida-largura-de-leitura)">
        {/* Sem sobrancelha com o nome da conta: ele já está no card de usuário
            do rodapé, e rótulo repetido acima do título é decoração. */}
        <header className="mb-8">
          <h1 className="text-titulo-de-pagina font-semibold text-ink">
            Falta contar sobre o seu negócio
          </h1>
          <p className="mt-3 max-w-[62ch] text-corpo text-muted">
            É o único passo que depende de você agora. Do resto os agentes cuidam, e você aprova
            antes de qualquer coisa ir para o ar.
          </p>
        </header>

        {/*
          O medidor vem antes da jornada, não depois: o ADR-0007 §2 concede
          progresso na largada, e a concessão só funciona se for a primeira
          coisa lida. Depois da lista, ela viraria resumo do que já se viu.
        */}
        <div className="mb-10 max-w-(--medida-largura-de-cartao)">
          <Medidor rotulo="Sua conta" de={1} ate={5} descricao="1 de 5 passos" />
        </div>

        <Jornada passos={PASSOS} />
      </div>

      {/*
        A única seção extra, e ela tem conteúdo de verdade. Vale porque o passo
        pendente depende do cliente e pode demorar: dar o que fazer enquanto
        isso é retenção honesta. Carrossel, não grade — é navegável e nada aqui
        é crítico (§1.11).
      */}
      <SecaoDePagina
        titulo="Enquanto isso, entenda o terreno"
        descricao="Aulas curtas sobre o que faz um anúncio funcionar para negócio de bairro."
        acao={
          <Link href="/aprender" className={elo}>
            Ver todas
          </Link>
        }
      >
        {/* Cursos e não aulas: quem ainda não ativou a conta precisa escolher
            um assunto, não cair no meio de um módulo. */}
        <Carrossel rotulo="Cursos em destaque">
          {(await cursosRecentes(4)).map((curso) => (
            <div key={curso.id} className="w-(--grade-largura-minima-de-cartao) shrink-0">
              <CartaoDeMidia
                titulo={curso.titulo}
                descricao={curso.descricao}
                imagem={curso.capa}
                alt={`Capa do curso ${curso.titulo}`}
                proporcao="paisagem"
                href={`/aprender/${curso.slug}`}
                Link={Link}
              />
            </div>
          ))}
        </Carrossel>
      </SecaoDePagina>

      <p className="max-w-(--medida-largura-de-leitura) border-t border-line pt-6 text-apoio text-muted">
        Precisa de algo fora dessa ordem?{' '}
        <EloDeAjuda sobre="Início — antes da ativação">Envie uma solicitação</EloDeAjuda>.
      </p>
    </div>
  );
}

/* ─────────────────────────── Depois da ativação ────────────────────────── */

/**
 * O painel único do ADR-0016, em quatro faixas.
 *
 * A ordem responde às perguntas de quem chegou por um link do agente, na
 * ordem em que elas aparecem: **em qual negócio estou** (saudação), **está
 * funcionando** (números), **o que mais dá para fazer** (acessos), **o que
 * mudou** (novidades).
 *
 * **Duas seções da home antiga saíram, e o motivo de cada uma é diferente.**
 *
 * "Ativas agora" mostrava os cartões das campanhas no ar. Ela responde a
 * mesma pergunta que a faixa de números — "está rodando?" — com mais área e
 * menos resposta, e `/anuncios` existe inteira para isso, a um acesso rápido
 * de distância. Se a falta dela aparecer em uso, é a quinta faixa a
 * considerar.
 *
 * "O que os agentes fizeram" era `ATIVIDADE` em lista. A faixa de novidades é
 * a mesma informação com mensagem inteira, atribuição de quem agiu e modal de
 * leitura — uma notificação de `origem: 'agente'` **é** a ação do agente.
 */
async function DepoisDaAtivacao() {
  const [PESSOA, CONTA, LISTA, METRICAS, AVISOS, PEDIDOS] = await Promise.all([
    perfil(),
    conta(),
    campanhas(),
    metricasPorPeriodo(),
    notificacoes(),
    solicitacoes(),
  ]);

  const esperando = PEDIDOS.filter(
    (pedido) => pedido.contaId === CONTA.id && pedido.estado === 'pendente',
  ).length;

  return (
    <div className="flex flex-col gap-12">
      {/*
        Faixa 1 — saudação.

        A home no modo pendente abre com a tarefa, não com "olá": lá existe uma
        única coisa a fazer, e ela merece a linha de maior peso. Aqui não há
        pendência única, e a linha passa a servir para orientar quem chegou por
        um link — quem sou, em qual negócio estou (ADR-0016 §2).

        Sem `CabecalhoDePagina`: ele existe para título + descrição + ação, e
        esta faixa não tem ação. A ação do painel está nos acessos rápidos.
      */}
      <div>
        <h1 className="text-titulo-de-pagina font-semibold text-ink">
          Olá, {primeiroNome(PESSOA.nome)}
        </h1>
        <p className="mt-1 text-apoio text-muted">
          {CONTA.nome} · {CONTA.cidade}
        </p>
      </div>

      {/* Faixa 2 — está funcionando? */}
      <NumerosDoPainel campanhas={LISTA} metricasPorPeriodo={METRICAS} />

      {/* Faixa 3 — o que mais dá para fazer. Era o menu lateral. */}
      <SecaoDePagina titulo="Acessos rápidos">
        {/*
          Duas colunas e não a `grade-de-cartoes`: a grade por `minmax` abre
          três colunas na largura do app e deixaria um terço vazio ao lado de
          dois cartões. Com dois, metade cada é o arranjo que não tem buraco.
        */}
        <div className="grid gap-(--grade-gutter) amplo:grid-cols-2">
          <CartaoDeAcesso
            rotulo="Gerenciador de anúncios"
            apoio="O que está no ar e quanto trouxe de retorno"
            icone={GerenciadorDeAnuncios}
            href="/anuncios"
            Link={Link}
          />
          <CartaoDeAcesso
            rotulo="Plano de mídia"
            apoio="Onde cada real da sua verba vai"
            icone={Metricas}
            href="/plano/midia"
            Link={Link}
          />
        </div>

        {/*
          Os quatro de administração em linha, não em cartão.

          A forma codifica a importância: cartão para o que se **acompanha**,
          linha para o que se **visita quando precisa**. Seis cartões idênticos
          davam ao caminho do dinheiro a mesma presença da área de aulas — e
          uma tela em que tudo pesa igual é uma tela sem hierarquia.

          É a mesma distinção que fez `/configuracoes` existir como seção à
          parte: o que se usa e o que se administra são coisas diferentes.
        */}
        <ListaDeAcessos rotulo="Sua conta" className="mt-4">
          <li>
            <LinhaDeAcesso
              rotulo="Criativos"
              icone={Imagem}
              href="/configuracoes/negocio/criativos"
              Link={Link}
            />
          </li>
          <li>
            <LinhaDeAcesso
              rotulo="Cobranças"
              icone={Fee}
              href="/configuracoes/cobrancas"
              Link={Link}
            />
          </li>
          <li>
            <LinhaDeAcesso
              rotulo="Solicitações"
              icone={Solicitacoes}
              href="/configuracoes/solicitacoes"
              Link={Link}
              // O contador só aparece havendo o que contar: selo fixo em item
              // sem trabalho acumulado treina o olho a ignorar todos.
              {...(esperando > 0
                ? {
                    selo: (
                      <Selo tom="pendente">
                        {esperando} esperando {esperando === 1 ? 'resposta' : 'respostas'}
                      </Selo>
                    ),
                  }
                : {})}
            />
          </li>
          <li>
            <LinhaDeAcesso rotulo="Aprender" icone={Aprender} href="/aprender" Link={Link} />
          </li>
        </ListaDeAcessos>
      </SecaoDePagina>

      {/* Faixa 4 — o que mudou. Era o sino do rodapé da barra lateral. */}
      <NovidadesDoPainel iniciais={AVISOS} />

      {/*
        O pedido de ajuda fica no fim, e continua existindo sem a moldura: o
        botão flutuante do `ProvedorDeAjuda` é de toda tela, e esta linha é o
        caminho nomeado para quem não o encontrar.
      */}
      <p className="max-w-(--medida-largura-de-leitura) border-t border-line pt-6 text-apoio text-muted">
        Precisa de algo que não está aqui? <EloDeAjuda sobre="Início">Fale com a equipe</EloDeAjuda>
        .
      </p>
    </div>
  );
}

/**
 * "Olá, Marcos" e não "Olá, Marcos Antônio Souza".
 *
 * A saudação é a linha de maior peso de uma tela de apoio; um nome completo
 * de quatro palavras a transforma num cabeçalho de cadastro. O nome inteiro
 * continua em Configurações, onde a pergunta é "meus dados estão certos?".
 */
function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

/* ────────────────────────── Carregando e erro ──────────────────────────── */

function InicioCarregando() {
  return (
    <AreaCarregando rotulo="Carregando seu painel">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-56" />
          <Esqueleto className="h-4 w-72" />
        </div>

        {/* O esqueleto tem a forma do resultado (§4): quatro métricas e uma
            grade de cartões, nas mesmas posições que o conteúdo vai ocupar. */}
        <div className="grade-de-cartoes">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Esqueleto className="h-4 w-28" />
              <Esqueleto className="h-8 w-36" />
            </div>
          ))}
        </div>

        <GradeDeCartoes>
          {[0, 1].map((i) => (
            <CartaoDeMidia key={i} titulo="" carregando />
          ))}
        </GradeDeCartoes>
      </div>
    </AreaCarregando>
  );
}

function InicioComErro() {
  return (
    <div className="max-w-(--medida-largura-de-leitura) flex flex-col gap-6">
      <CabecalhoDePagina titulo="Início" />

      {/* "Erro é direção" (§4): diz o que houve, o que já está garantido, e
          qual é o próximo movimento de quem está lendo. */}
      <Alerta tom="erro">
        Não consegui carregar os dados das suas campanhas. O que está no ar continua rodando — isto
        afeta só esta tela.
      </Alerta>

      <div className="flex flex-wrap items-center gap-4">
        <BotaoDeRecarregar />
        <EloDeAjuda sobre="Erro ao carregar o painel de Início" tipo="outro">
          Avisar a equipe
        </EloDeAjuda>
      </div>
    </div>
  );
}
