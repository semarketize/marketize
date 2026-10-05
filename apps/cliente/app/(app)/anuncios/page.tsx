import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeMidia,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  VoltarPara,
  elo,
} from '@marketize/ui';
import {
  campanhas,
  cicloAtual,
  metricasPorPeriodo,
  objetivos,
  verbaSemTaxa,
} from '../../_dados/campanhas';
import { criativosAprovados, postsDoInstagram } from '../../_dados/criativos';
import { conta, ofertas } from '../../_dados/negocio';
import type { Campanha } from '@marketize/core/dominio';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { EloDeAjuda } from '../_componentes/PedirAjuda';
import { CriarCampanha } from './CriarCampanha';
import { FaixaDoMes } from './FaixaDoMes';
import { ListaDeCampanhas } from './ListaDeCampanhas';

/**
 * O teto de gasto do mês e o quanto dele já está comprometido.
 *
 * Em número, não na string formatada que o fixture entrega: o passo da verba
 * no assistente precisa **somar** e **comparar** para mostrar quanto sobra.
 * Somar `"R$ 2.000,00"` é impossível.
 *
 * Não confundir com a faixa da taxa: o teto é o limite que o cliente definiu
 * para o gasto (RF-34), e a faixa sai do acumulado do ciclo (ADR-0009). São
 * dois números sobre o mesmo mês que respondem coisas diferentes, e por isso o
 * teto é maior que o declarado — sobra espaço para investir mais.
 *
 * Era R$ 2.000 e coincidia com o piso da faixa de 20%, o que deixava o
 * assistente sem folga nenhuma: qualquer valor cabível produzia taxa zero, e a
 * tela de pagamento ficava inalcançável para revisão.
 */
const VERBA_MENSAL = 5000;

/**
 * Quanto da verba do mês já está comprometido.
 *
 * Ativa **e** pausada, a mesma base do ciclo.
 *
 * Contava só as ativas, e por isso o medidor dizia "R$ 1.200 comprometidos"
 * enquanto o incentivo de faixa, logo abaixo, dizia "você já declarou
 * R$ 1.700 este mês" — dois números para a mesma coisa na mesma tela. Verba de
 * campanha pausada continua comprometida: ela foi declarada, foi paga e volta a
 * gastar no instante em que alguém religa o interruptor.
 *
 * Em revisão fica de fora: não foi declarada nem paga.
 *
 * Deixou de ser constante de módulo quando as campanhas passaram a vir de
 * `_dados/`: uma soma calculada na importação fixa o valor do primeiro
 * carregamento do processo, e com dado de banco isso é um número velho servido
 * para sempre.
 */
function comprometidoDe(lista: Campanha[]): number {
  return lista
    .filter((c) => c.estado === 'ativa' || c.estado === 'pausada')
    .reduce((soma, c) => {
      const valor = Number.parseFloat(c.verba.replace(/[^\d,]/g, '').replace(',', '.'));
      return soma + (Number.isFinite(valor) ? valor : 0);
    }, 0);
}

export const metadata = { title: 'Gerenciador de anúncios · Marketize' };

export default async function Campanhas({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <CampanhasCarregando />;
  if (estado === 'erro') return <CampanhasComErro />;
  if (estado === 'vazio') return <CampanhasVazio />;

  const [LISTA, CICLO, SALDO, OBJETIVOS, OFERTAS, CRIATIVOS, POSTS, METRICAS, CONTA] =
    await Promise.all([
      campanhas(),
      cicloAtual(),
      verbaSemTaxa(),
      objetivos(),
      ofertas(),
      criativosAprovados(),
      postsDoInstagram(),
      metricasPorPeriodo(),
      conta(),
    ]);

  return (
    <div className="flex flex-col gap-10">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Gerenciador de anúncios"
        descricao="O que está no ar, quanto custou e o que trouxe de retorno."
        acao={
          <CriarCampanha
            objetivos={OBJETIVOS}
            ofertas={OFERTAS}
            // Só os aprovados, e o filtro mora em `_dados/criativos`: oferecer
            // um criativo não aprovado é oferecer algo que a plataforma pode
            // recusar depois, e a recusa chegaria como erro sem causa aparente.
            criativos={CRIATIVOS}
            posts={POSTS}
            verbaMensal={VERBA_MENSAL}
            comprometido={comprometidoDe(LISTA)}
            ciclo={CICLO}
            {...(SALDO !== undefined ? { saldo: SALDO } : {})}
            negocio={CONTA.nome}
          />
        }
      />

      {/*
        A faixa do mês vem antes do resumo porque responde à pergunta anterior:
        "quanto estou investindo e quanto isso me custa" precede "como foi o
        desempenho". E ela fica fora do `ListaDeCampanhas` de propósito — lá
        dentro há um seletor de período, e um bloco de ciclo mensal naquela
        seção pareceria governado por ele.
      */}
      <FaixaDoMes ciclo={CICLO} {...(SALDO !== undefined ? { saldo: SALDO } : {})} />

      {/*
        Resumo, filtros e lista saem de um componente cliente: o período e o
        interruptor de cada linha mudam a tela na hora, e renderizados no
        servidor ficariam parados. A página continua servidor e só resolve o
        estado da tela.
      */}
      <ListaDeCampanhas campanhas={LISTA} metricasPorPeriodo={METRICAS} />
    </div>
  );
}

function CampanhasVazio() {
  return (
    <div className="flex flex-col gap-8">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      {/*
        Sem "Criar campanha" aqui, de propósito. O vazio desta tela significa
        que a conta ainda não foi ativada — não há conta de anúncios conectada
        nem plano de mídia aprovado. Oferecer o assistente seria oferecer um
        caminho que termina em erro três passos adiante.
      */}
      <CabecalhoDePagina
        titulo="Gerenciador de anúncios"
        descricao="O que está no ar, quanto custou e o que trouxe de retorno."
      />

      {/* A ação é um link de verdade para o passo que destrava a tela, não um
          botão desabilitado. Botão que não faz nada ensina a desconfiar dos
          botões. A prévia mostra a forma do que vai chegar (§1.10). */}
      <EstadoVazio
        titulo="Nenhuma campanha ainda"
        descricao="Quando você aprovar o plano de mídia e conectar sua conta de anúncios, a primeira campanha aparece aqui — com gasto do dia, alcance e o que chegou de contato."
        acao={
          <Link href="/" className={elo}>
            Ver o que falta para colocar no ar
          </Link>
        }
        previa={
          <GradeDeCartoes>
            {[0, 1, 2, 3].map((i) => (
              <CartaoDeMidia key={i} titulo="" carregando />
            ))}
          </GradeDeCartoes>
        }
      />
    </div>
  );
}

function CampanhasCarregando() {
  return (
    <AreaCarregando rotulo="Carregando campanhas">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-48" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>

        <div className="grade-de-cartoes">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Esqueleto className="h-4 w-28" />
              <Esqueleto className="h-8 w-32" />
            </div>
          ))}
        </div>

        {/* A forma do resultado (§4): quatro números e depois linhas de
            tabela — não mais uma grade de cartões. */}
        <div className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Esqueleto key={i} className="h-16 w-full rounded-container" />
          ))}
        </div>
      </div>
    </AreaCarregando>
  );
}

function CampanhasComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      {/*
        A volta também aqui, e não só no estado com dados: sem moldura de
        navegação, uma tela de erro sem migalha é um beco — a pessoa falhou em
        ver o que queria e não tem como sair sem o botão do navegador.
      */}
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina titulo="Gerenciador de anúncios" />

      <Alerta tom="erro">
        Não consegui buscar os números na plataforma de anúncios. As campanhas continuam rodando
        normalmente — só o relatório desta tela está atrasado.
      </Alerta>

      <p className="text-corpo text-muted">
        Costuma se resolver sozinho em alguns minutos. Se continuar,{' '}
        <EloDeAjuda sobre="Erro ao carregar o relatório de anúncios" tipo="outro">
          avise a equipe
        </EloDeAjuda>
        .
      </p>
    </div>
  );
}
