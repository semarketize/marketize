import Link from 'next/link';
import { CabecalhoDePagina, SecaoDePagina, elo } from '@marketize/ui';
import { carregarConta } from '../dados';
import { painelDaConta } from '../../../../_dados/intervencao';
import { ListaDeCampanhas, type CampanhaNaTela } from './ListaDeCampanhas';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Campanhas · ${conta.nome} · Gestor` };
}

/**
 * As campanhas da conta — e, diferente do portal do cliente, com o erro da
 * Meta à vista e um interruptor que chama a plataforma de verdade.
 *
 * Era fixture, e o comentário do arquivo anterior dizia que "a intervenção
 * real entra na Fase 9". É esta.
 */
export default async function CampanhasDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const painel = await painelDaConta(conta.id);

  const campanhas: CampanhaNaTela[] = (painel?.campanhas ?? []).map((c) => ({
    id: c.id,
    estado: c.estado,
    idNaMeta: c.idNaMeta,
    verbaEmReais: (c.verbaTotalCentavos / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }),
    periodo: `${data(c.inicio)} a ${data(c.termino)}`,
    erro: c.erro,
  }));

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Campanhas"
        descricao={`O que ${conta.nome} tem na Meta, com o que deu errado e o que dá para fazer.`}
        acao={
          <Link href={`/contas/${conta.id}`} className={elo}>
            Voltar à visão geral
          </Link>
        }
      />

      <SecaoDePagina
        titulo="Na conta de anúncio"
        descricao="Da mais recente para a mais antiga. Pausar e retomar vão para a Meta antes de constar aqui."
      >
        <ListaDeCampanhas accountId={conta.id} nomeDaConta={conta.nome} campanhas={campanhas} />
      </SecaoDePagina>
    </div>
  );
}

const data = (quando: Date) =>
  quando.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
