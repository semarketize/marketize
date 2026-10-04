import {
  Alerta,
  CabecalhoDePagina,
  Card,
  Miniatura,
  NadaPendente,
  SecaoDePagina,
  Selo,
  Tabela,
  TituloDeCard,
  type ColunaDeTabela,
} from '@marketize/ui';
import { type Campanha, type MetricasPorPeriodo } from '@marketize/core/dominio';
import { metricasPorPeriodo } from '../../../../_dados/campanhas';
import { carregarConta } from '../dados';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Campanhas · ${conta.nome} · Gestor` };
}

/**
 * As campanhas da conta, com o teto de gasto à vista.
 *
 * **Sem interruptor de pausar nesta tela, ao contrário do app cliente.** Lá a
 * pessoa pausa a própria campanha e o desfazer do toast é rede suficiente.
 * Aqui quem age é um operador sobre a verba de outra pessoa, e o invariante
 * manda registrar em `audit_log` — ação de um clique, sem confirmação e sem
 * registro visível, é o caminho mais curto para alguém pausar a campanha da
 * conta errada. A intervenção real entra na Fase 9, por solicitação com
 * autor e motivo.
 */
function colunasCom(metricas: MetricasPorPeriodo): Array<ColunaDeTabela<Campanha>> {
  return [
    {
      chave: 'campanha',
      rotulo: 'Campanha',
      fixa: true,
      celula: (c) => (
        <div className="flex items-center gap-3">
          <span className="w-10 shrink-0">
            <Miniatura src={c.criativo} alt={`Criativo de ${c.nome}`} proporcao="quadrado" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-ink">{c.nome}</span>
            <span className="block truncate text-micro text-muted">anúncios {c.plataforma}</span>
          </span>
        </div>
      ),
    },
    {
      chave: 'estado',
      rotulo: 'Status',
      celula: (c) =>
        c.estado === 'ativa' ? (
          <Selo tom="aprovado">Ativo</Selo>
        ) : c.estado === 'pausada' ? (
          <Selo tom="neutro">Pausada</Selo>
        ) : (
          <Selo tom="pendente">Em revisão</Selo>
        ),
    },
    {
      chave: 'origem',
      rotulo: 'Origem',
      secundaria: true,
      celula: (c) =>
        c.criadaPorAgente ? (
          <Selo tom="automatico">Agente</Selo>
        ) : (
          <Selo tom="neutro">Cliente</Selo>
        ),
    },
    { chave: 'verba', rotulo: 'Verba', numerica: true, celula: (c) => c.verba },
    {
      chave: 'gasto',
      rotulo: 'Gasto (30 dias)',
      numerica: true,
      celula: (c) => metricas['30dias'][c.id]?.gasto ?? '—',
    },
  ];
}

export default async function CampanhasDaConta({ params }: { params: Promise<{ id: string }> }) {
  const [{ conta, campanhas }, metricas] = await Promise.all([
    carregarConta(params),
    metricasPorPeriodo(),
  ]);
  const COLUNAS = colunasCom(metricas);

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Campanhas"
        descricao={`Tudo que está ou esteve no ar na conta de ${conta.nome}.`}
      />

      <SecaoDePagina
        titulo="Teto de gasto"
        descricao="Verificado antes de qualquer escrita na plataforma de anúncios, inclusive a do agente."
      >
        <Card className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="max-w-[62ch]">
            <TituloDeCard como="h3">{conta.verbaMensal} no ciclo</TituloDeCard>
            <p className="mt-1 text-apoio text-muted">
              O teto é do cliente sobre o sistema inteiro (RF-34). Alterá-lo é solicitação com autor
              e motivo, não um campo editável aqui.
            </p>
          </div>
        </Card>
      </SecaoDePagina>

      <SecaoDePagina titulo="Lista">
        <Tabela
          rotulo={`Campanhas de ${conta.nome}`}
          colunas={COLUNAS}
          itens={campanhas}
          chaveDe={(c) => c.id}
          vazio={
            <NadaPendente
              titulo="Nenhuma campanha ainda"
              descricao="Esta conta não chegou a colocar nada no ar. A visão geral mostra em que ponto da ativação ela parou."
            />
          }
        />
      </SecaoDePagina>

      {campanhas.some((c) => c.criadaPorAgente) ? (
        <Alerta tom="informacao">
          Campanhas marcadas como <strong className="font-medium">Agente</strong> foram criadas
          dentro do envelope do ADR-0006 e consomem verba que o cliente já declarou e pagou — elas
          nunca geram cobrança nova.
        </Alerta>
      ) : null}
    </div>
  );
}
