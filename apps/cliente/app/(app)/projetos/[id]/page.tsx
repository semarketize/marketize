import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  CabecalhoDePagina,
  CartaoDeMidia,
  GradeDeCartoes,
  Icone,
  Metrica,
  SecaoDePagina,
  Selo,
  elo,
} from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { CAMPANHAS, CRIATIVOS, PROJETOS, type Projeto } from '@marketize/fixtures';

export function generateStaticParams() {
  return PROJETOS.map((projeto) => ({ id: projeto.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const projeto = PROJETOS.find((p) => p.id === id);
  return { title: projeto ? `${projeto.nome} · Marketize` : 'Marketize' };
}

function seloDe(projeto: Projeto) {
  if (projeto.estado === 'no_ar') return <Selo tom="aprovado">No ar</Selo>;
  if (projeto.estado === 'em_producao') return <Selo tom="pendente">Em produção</Selo>;
  return <Selo tom="neutro">Concluído</Selo>;
}

/**
 * O que um projeto produziu — fluxo-e-navegacao.md §5.1.
 *
 * É a tela que justifica a separação entre projeto e campanha: aqui o criativo
 * aparece ao lado do anúncio em que ele foi usado e do post que saiu do mesmo
 * trabalho. Espalhado por três telas, ninguém liga uma coisa à outra.
 *
 * As campanhas linkam para o Gerenciador de anúncios em vez de repetirem os
 * controles aqui: operar mídia é trabalho de lá, e duplicar o botão de pausar
 * em dois lugares é como duas telas passam a discordar sobre o mesmo estado.
 */
export default async function ProjetoAberto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projeto = PROJETOS.find((p) => p.id === id);

  if (projeto === undefined) notFound();

  const criativos = CRIATIVOS.filter((criativo) => projeto.criativos.includes(criativo.id));
  const campanhas = CAMPANHAS.filter((campanha) => projeto.campanhas.includes(campanha.id));

  return (
    <div className="flex flex-col gap-10">
      {/* Migalha, não seta solta: dizer para onde volta é o que a seta sozinha não faz. */}
      <Link
        href="/projetos"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Projetos
      </Link>

      <CabecalhoDePagina
        titulo={projeto.nome}
        descricao={projeto.objetivo}
        acao={seloDe(projeto)}
      />

      <section aria-label="O que este projeto produziu" className="flex flex-wrap gap-x-12 gap-y-6">
        <Metrica rotulo="Criativos" valor={String(criativos.length)} apoio="imagens e vídeos" />
        <Metrica rotulo="Anúncios" valor={String(campanhas.length)} apoio="campanhas no Meta" />
        <Metrica rotulo="Posts" valor={String(projeto.posts)} apoio="publicações orgânicas" />
        <Metrica rotulo="Criado em" valor={projeto.criadoEm} />
      </section>

      {criativos.length > 0 ? (
        <SecaoDePagina
          titulo="Criativos"
          descricao="As peças feitas para este projeto."
          acao={
            <Link href="/negocio/criativos" className={elo}>
              Ver todos os criativos
            </Link>
          }
        >
          {/*
            Proporção quadrada fixa, e não a do criativo, pelo mesmo motivo da
            galeria em /negocio/criativos: numa grade, misturar retrato com
            quadrado desalinha os rótulos e a leitura vira escada. A proporção
            real do criativo importa onde ela é o assunto — na galeria dele,
            não num resumo do projeto.
          */}
          <GradeDeCartoes>
            {criativos.map((criativo) => (
              <CartaoDeMidia
                key={criativo.id}
                titulo={criativo.nome}
                imagem={criativo.imagem}
                alt={criativo.nome}
                proporcao="quadrado"
                selo={
                  criativo.aprovado ? (
                    <Selo tom="aprovado">Aprovado</Selo>
                  ) : (
                    <Selo tom="pendente">Em análise</Selo>
                  )
                }
              />
            ))}
          </GradeDeCartoes>
        </SecaoDePagina>
      ) : null}

      {campanhas.length > 0 ? (
        <SecaoDePagina
          titulo="Anúncios"
          descricao="O que este projeto colocou no ar. Verba e pausa se ajustam no gerenciador."
        >
          <GradeDeCartoes>
            {campanhas.map((campanha) => (
              <CartaoDeMidia
                key={campanha.id}
                titulo={campanha.nome}
                descricao={`${campanha.gasto} gastos de ${campanha.verba}`}
                imagem={campanha.criativo}
                alt={`Criativo da campanha ${campanha.nome}`}
                href={`/anuncios/${campanha.id}`}
                Link={Link}
                selo={
                  campanha.estado === 'ativa' ? (
                    <Selo tom="aprovado">No ar</Selo>
                  ) : (
                    <Selo tom="neutro">Parada</Selo>
                  )
                }
                rodape={
                  <p className="text-apoio text-muted tabular-nums">
                    {campanha.resultados} resultados · {campanha.custoPorResultado} cada
                  </p>
                }
              />
            ))}
          </GradeDeCartoes>
        </SecaoDePagina>
      ) : null}

      <SecaoDePagina
        titulo="Posts"
        descricao={
          projeto.posts > 0
            ? `${projeto.posts} ${projeto.posts === 1 ? 'publicação saiu' : 'publicações saíram'} deste projeto.`
            : 'Nenhuma publicação saiu deste projeto ainda.'
        }
      >
        {/*
          Sem lista: o Gerenciagram ainda não existe, e inventar cartões de post
          aqui prometeria uma tela que não abre. O número já está na métrica
          acima; esta seção diz onde eles vão aparecer quando a ferramenta
          nascer.
        */}
        <p className="max-w-[62ch] text-corpo text-muted">
          Quando o Gerenciagram ficar pronto, cada post aparece aqui com o resultado que teve —
          junto dos criativos e anúncios do mesmo trabalho.{' '}
          <Link href="/ferramentas/gerenciagram" className={elo}>
            Ver o que vem por aí
          </Link>
        </p>
      </SecaoDePagina>
    </div>
  );
}
