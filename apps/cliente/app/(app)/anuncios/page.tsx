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
import { campanhas, cicloAtual, metricasPorPeriodo, verbaSemTaxa } from '../../_dados/campanhas';
import { planoDeMidia } from '../../_dados/planos';
import { numeroDoAgente } from '../../_dados/agente';
import { conta } from '../../_dados/negocio';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { EloDeAjuda } from '../_componentes/PedirAjuda';
import { SubirCampanha } from './SubirCampanha';
import { FaixaDoMes } from './FaixaDoMes';
import { ListaDeCampanhas } from './ListaDeCampanhas';

/*
  **O teto de gasto e o comprometido saíram com o assistente.**

  Eram `VERBA_MENSAL = 5000` e `comprometidoDe()`, e existiam para o passo da
  verba calcular quanto ainda cabia no mês. Com a campanha subindo pela
  conversa, essa conta deixa de ser da tela: o invariante manda verificar o
  teto **antes da chamada de escrita**, no servidor, com o valor gravado na
  plataforma e lido de volta — não sobre um número digitado num formulário.

  Quem precisar mostrar isso de novo numa tela, mostre a partir do ciclo
  (`cicloAtual()`), que é a fonte que o ADR-0009 define.
*/

export const metadata = { title: 'Gerenciador de anúncios · Marketize' };

export default async function Campanhas({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <CampanhasCarregando />;
  if (estado === 'erro') return <CampanhasComErro />;
  if (estado === 'vazio') return <CampanhasVazio />;

  const [LISTA, CICLO, SALDO, METRICAS, CONTA, PLANO, NUMERO] = await Promise.all([
    campanhas(),
    cicloAtual(),
    verbaSemTaxa(),
    metricasPorPeriodo(),
    conta(),
    planoDeMidia(),
    numeroDoAgente(),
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
          <SubirCampanha
            previstas={PLANO.campanhas}
            negocio={CONTA.nome}
            numero={NUMERO}
            ciclo={CICLO}
            {...(SALDO !== undefined ? { saldo: SALDO } : {})}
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
