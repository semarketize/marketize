import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDePagina, Icone, Selo } from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import {
  campanha as acharCampanha,
  campanhas,
  metricasPorPeriodo,
} from '../../../_dados/campanhas';
import { criativosAprovados } from '../../../_dados/criativos';
import { Detalhe } from './Detalhe';
import { InterruptorDaCampanha } from './ControlesDaCampanha';

/**
 * O título da aba nomeia a campanha.
 *
 * Sem isto a aba dizia só "Marketize" — e quem abre três campanhas em três
 * abas para comparar fica com três abas idênticas, que é exatamente o caso em
 * que o título do documento é a única pista disponível.
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campanha = await acharCampanha(id);

  return {
    title:
      campanha === undefined
        ? 'Campanha não encontrada · Marketize'
        : `${campanha.nome} · Marketize`,
  };
}

export async function generateStaticParams() {
  return (await campanhas()).map((c) => ({ id: c.id }));
}

export default async function DetalheDaCampanha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campanha = await acharCampanha(id);

  // O §10 prevê 404 que nomeia o que não foi encontrado — o `not-found.tsx`
  // da raiz faz isso; aqui basta acioná-lo.
  if (campanha === undefined) notFound();

  const [METRICAS, APROVADOS] = await Promise.all([metricasPorPeriodo(), criativosAprovados()]);

  return (
    <div className="flex flex-col gap-8">
      {/* Migalha, não seta solta: dizer *para onde* volta é o que a seta sozinha não faz. */}
      <Link
        href="/anuncios"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Gerenciador de anúncios
      </Link>

      <CabecalhoDePagina
        titulo={campanha.nome}
        descricao={`${campanha.gasto} gastos de ${campanha.verba} · anúncios ${campanha.plataforma}`}
        // Sem condicional em `ativa`: antes, uma campanha pausada não tinha
        // como voltar ao ar a partir daqui — a única saída era retornar à
        // lista. O interruptor cobre os dois sentidos e some sozinho no
        // estado que não tem o que ligar.
        acao={<InterruptorDaCampanha nome={campanha.nome} estadoInicial={campanha.estado} />}
      />

      {/*
        Só o selo que o interruptor **não** diz. Com o interruptor no
        cabeçalho anunciando "Ativo"/"Pausada", um selo ao lado repetindo isso
        é a mesma duplicação que saiu da tabela — e "Em revisão" continua
        precisando de selo porque ali não há interruptor nenhum.
      */}
      {campanha.estado === 'em_revisao' || campanha.criadaPorAgente ? (
        <div className="flex flex-wrap items-center gap-3">
          {campanha.estado === 'em_revisao' ? <Selo tom="pendente">Em revisão</Selo> : null}
          {campanha.criadaPorAgente ? <Selo tom="automatico">Criada pelo agente</Selo> : null}
        </div>
      ) : null}

      <Detalhe campanha={campanha} metricasPorPeriodo={METRICAS} aprovados={APROVADOS} />
    </div>
  );
}
