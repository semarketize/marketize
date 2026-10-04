import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeMidia,
  Carrossel,
  Esqueleto,
  GradeDeCartoes,
  Jornada,
  Medidor,
  Metrica,
  SecaoDePagina,
  Selo,
  aparenciaDeBotao,
  elo,
  type PassoDaJornada,
} from '@marketize/ui';
import { campanhas } from '../_dados/campanhas';
import { conta } from '../_dados/negocio';
import { atividade } from '../_dados/atividade';
import { cursosRecentes } from '../_dados/cursos';
import { lerEstado, type PropsDePagina } from '../_dev/estado';
import { EloDeAjuda } from './_componentes/PedirAjuda';
import { BotaoDeRecarregar } from '../_pagina/BotaoDeRecarregar';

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

async function DepoisDaAtivacao() {
  const [LISTA, CONTA, ATIVIDADE] = await Promise.all([campanhas(), conta(), atividade()]);

  // Só o que está no ar: este é o painel de "como vai agora", e campanha
  // pausada ou em revisão não tem desempenho de hoje para mostrar.
  const NO_AR = LISTA.filter((c) => c.estado === 'ativa');

  return (
    <div className="flex flex-col gap-12">
      <CabecalhoDePagina
        titulo="Início"
        descricao={`${CONTA.nome} · ${CONTA.cidade}`}
        // A ação de maior peso da tela leva ao caminho do dinheiro. Era
        // "Criar novo", que abria um projeto; com `/projetos` fora do MVP
        // (ADR-0013) a unidade de trabalho do produto passou a ser a campanha.
        //
        // Link para o assistente, e não o assistente aqui: ele precisa de
        // objetivos, ofertas, criativos, posts, ciclo e saldo para calcular a
        // taxa, e carregar tudo isso na home para um botão seria pagar a
        // conta de uma tela que a pessoa talvez nem abra.
        acao={
          <Link href="/anuncios" className={aparenciaDeBotao({ variante: 'primaria' })}>
            Criar campanha
          </Link>
        }
      />

      {/*
        Quatro métricas, não seis. O §3 (Hick e Miller) limita o que se compara
        de relance, e verba, custo, resultados e fee são os quatro números que o
        dono do negócio de fato usa para decidir.
      */}
      <section aria-label="Resumo do mês" className="grade-de-cartoes">
        <Metrica rotulo="Verba do mês" valor={CONTA.verbaMensal} apoio="setembro" />
        <Metrica
          rotulo="Custo por resultado"
          valor="R$ 4,14"
          variacao="12%"
          sentido="desceu"
          leitura="boa"
          apoio="últimos 7 dias"
        />
        <Metrica rotulo="Resultados" valor="171" apoio="desde 01/09" />
        <Metrica rotulo="Taxa de gestão" valor={CONTA.feeAplicado} apoio={CONTA.faixaDeFee} />
      </section>

      <SecaoDePagina
        titulo="Ativas agora"
        descricao="O que está rodando e o que cada campanha trouxe."
        acao={
          <Link href="/anuncios" className={elo}>
            Ver todas
          </Link>
        }
      >
        <GradeDeCartoes>
          {NO_AR.map((campanha) => (
            <CartaoDeMidia
              key={campanha.id}
              titulo={campanha.nome}
              // "Meta · R$ 612,40" lia como *meta*, o objetivo — ambiguidade
              // cara logo ao lado de um número de dinheiro. O gasto abre a
              // linha; a plataforma vai para o rodapé, onde é contexto.
              descricao={`${campanha.gasto} gastos de ${campanha.verba}`}
              imagem={campanha.criativo}
              alt={`Criativo da campanha ${campanha.nome}`}
              href={`/anuncios/${campanha.id}`}
              Link={Link}
              selo={
                campanha.criadaPorAgente ? (
                  <Selo tom="automatico">Criada pelo agente</Selo>
                ) : (
                  <Selo tom="aprovado">Ativo</Selo>
                )
              }
              rodape={
                <p className="text-apoio text-muted tabular-nums">
                  {campanha.resultados} resultados · {campanha.custoPorResultado} cada · anúncios{' '}
                  {campanha.plataforma}
                </p>
              }
            />
          ))}
        </GradeDeCartoes>
      </SecaoDePagina>

      <SecaoDePagina
        titulo="O que os agentes fizeram"
        descricao="Toda ação fica registrada, inclusive a que eles decidiram não tomar."
        acao={
          <Link href="/anuncios" className={elo}>
            Ver o histórico
          </Link>
        }
      >
        <ul className="flex flex-col">
          {ATIVIDADE.slice(0, 3).map((entrada) => (
            <li
              key={entrada.id}
              className="flex flex-col gap-1 border-b border-line py-4 last:border-b-0"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-corpo font-medium text-ink">{entrada.acao}</span>
                {entrada.desfecho === 'executada' ? (
                  <Selo tom="automatico">Executada automaticamente</Selo>
                ) : entrada.desfecho === 'aguardando' ? (
                  <Selo tom="pendente">Aguardando você</Selo>
                ) : (
                  <Selo tom="rejeitado">Bloqueada pela política</Selo>
                )}
                <span className="ml-auto text-micro text-muted">{entrada.quando}</span>
              </div>
              <p className="max-w-[68ch] text-apoio text-muted">{entrada.detalhe}</p>
            </li>
          ))}
        </ul>
      </SecaoDePagina>
    </div>
  );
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
