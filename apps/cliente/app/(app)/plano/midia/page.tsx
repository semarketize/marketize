import Link from 'next/link';
import {
  BarraDeAprovacao,
  BlocoDoAgente,
  CabecalhoDePagina,
  Card,
  Icone,
  Medidor,
  MemoriaDeCalculo,
  SecaoDePagina,
  TituloDeCard,
  VoltarPara,
  elo,
} from '@marketize/ui';
import { Avancar, Fee } from '@marketize/ui/icones';
import { planoDeMidia } from '../../../_dados/planos';
import { conta } from '../../../_dados/negocio';
import { valorEmReais } from '@marketize/core/dominio';
import { calcularCobranca } from '@marketize/core/taxa';
import { lerGeracao, type PropsDePagina } from '../../../_dev/estado';
import { GeracaoDoPlano } from '../GeracaoDoPlano';
import { MIDIA } from '../textos-de-geracao';
import { BotaoDeAjuda } from '../../_componentes/PedirAjuda';

export const metadata = { title: 'Plano de mídia · Marketize' };

/**
 * Arquétipo "documento com decisão", Fase 4.
 *
 * O fee aparece **antes** da aprovação, e essa é a primeira das cinco
 * investidas contra o gargalo dos 40% (fluxo-e-navegacao.md §7). Guardá-lo
 * para depois produziria o pior momento possível: a pessoa aprova, se anima, e
 * então descobre uma cobrança — que é exatamente onde a confiança quebra.
 *
 * Por isso a memória de cálculo não fica num acordeão nem atrás de um "ver
 * detalhes": ela é uma seção inteira, aberta, acima da barra de aprovação.
 *
 * **A conta sai do próprio plano, não de uma constante.** Importar um `FEE`
 * pronto deixava a tela livre para discordar das campanhas logo acima dela —
 * e foi o que aconteceu: o plano somava R$ 2.000 enquanto a memória mostrava
 * outro número. Somar as campanhas e passar por `calcularCobranca` é a única
 * forma de os dois não divergirem.
 *
 * **Aprovar o plano é o momento principal de cobrança** (ADR-0009). O
 * assistente de campanha existe para verba **além** do plano; aqui o cliente
 * declara o mês inteiro de uma vez, e é por isso que a faixa aplicada é a do
 * total — não a de cada campanha isolada.
 */

/**
 * O total do plano e a taxa que ele produz.
 *
 * Os R$ 2.000 não são coincidência: é o piso da faixa de 20%. Um plano de
 * R$ 1.800 custaria R$ 540 de taxa — mais que os R$ 400 deste — e propor isso
 * seria o agente dando um conselho que a tabela contradiz.
 */
const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
export default async function PlanoDeMidia({ searchParams }: PropsDePagina) {
  const geracao = lerGeracao(await searchParams);
  const [PLANO_DE_MIDIA, CONTA] = await Promise.all([planoDeMidia(), conta()]);

  const VERBA_DO_PLANO = PLANO_DE_MIDIA.campanhas.reduce(
    (soma, campanha) => soma + Math.round(valorEmReais(campanha.verba) * 100),
    0,
  );
  const COBRANCA_DO_PLANO = calcularCobranca({ declarado: VERBA_DO_PLANO });

  // Mesma regra do plano estratégico: sem plano inteiro, não há o que aprovar.
  // Mostrar a barra de aprovação sobre números pela metade seria pedir
  // decisão sobre uma conta que ainda está sendo somada — e aqui os números
  // são dinheiro.
  if (geracao !== 'pronto') {
    return (
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
        <CabecalhoDePagina
          titulo="Seu plano de mídia"
          descricao="Onde cada real da sua verba vai ser investido."
        />
        <GeracaoDoPlano
          estado={geracao}
          agente="Gestor de Mídia"
          parcial={MIDIA.parcial}
          completo={MIDIA.completo}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
        <CabecalhoDePagina
          titulo="Seu plano de mídia"
          descricao="Onde cada real da sua verba vai, e quanto a Marketize cobra por operar isso."
        />

        <BlocoDoAgente agente={PLANO_DE_MIDIA.agente} quando={PLANO_DE_MIDIA.quando}>
          <p className="text-titulo-de-card font-medium">{PLANO_DE_MIDIA.resumo}</p>

          <div className="mt-6 flex flex-col gap-5">
            {PLANO_DE_MIDIA.campanhas.map((campanha) => (
              <section
                key={campanha.nome}
                aria-label={campanha.nome}
                className="rounded-campo bg-paper p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="text-titulo-de-card font-medium text-ink">{campanha.nome}</h2>
                  <span className="text-secao font-semibold text-ink tabular-nums">
                    {campanha.verba}
                  </span>
                </div>

                <p className="mt-1 text-apoio text-muted">{campanha.objetivo}</p>

                {/*
                A barra mostra a fatia da verba. É o medidor, não um gráfico: a
                pergunta aqui é "quanto disso vai para cá", e uma barra responde
                melhor que uma fatia de pizza numa comparação de dois.
              */}
                <div className="mt-4">
                  <Medidor
                    // Só "Fatia da verba": o nome da campanha já é o título
                    // logo acima, e a `<section>` com `aria-label` dá o mesmo
                    // contexto a quem lê por leitor de tela. Repetir o nome no
                    // rótulo seria a mesma informação duas vezes na mesma caixa.
                    rotulo="Fatia da verba"
                    de={campanha.porcentagem}
                    ate={100}
                    descricao={`${campanha.porcentagem}% da verba`}
                  />
                </div>

                <p className="mt-4 max-w-[62ch] text-apoio text-ink">{campanha.justificativa}</p>
              </section>
            ))}
          </div>
        </BlocoDoAgente>

        <SecaoDePagina
          titulo="O que você paga"
          descricao="Dois pagamentos, para dois lugares diferentes. A verba nunca passa pela Marketize."
        >
          <Card className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <Icone de={Fee} tamanho="destaque" className="text-signal-600" />
              <TituloDeCard>Memória de cálculo</TituloDeCard>
            </div>

            <MemoriaDeCalculo
              linhas={[
                {
                  rotulo: 'Verba de mídia',
                  valor: emReais(VERBA_DO_PLANO),
                  detalhe: 'Vai direto para a Meta. A Marketize não toca nesse dinheiro.',
                },
                {
                  rotulo: 'Faixa aplicada',
                  valor:
                    COBRANCA_DO_PLANO.tipo === 'calculada'
                      ? `${String(COBRANCA_DO_PLANO.pontosBase / 100)}%`
                      : 'negociada',
                  detalhe:
                    'Incide sobre o investimento somado do mês. Quanto maior, menor a faixa.',
                },
              ]}
              total={{
                rotulo: 'Taxa de gestão',
                valor:
                  COBRANCA_DO_PLANO.tipo === 'calculada'
                    ? emReais(COBRANCA_DO_PLANO.aCobrar)
                    : 'a combinar',
                detalhe:
                  COBRANCA_DO_PLANO.tipo === 'calculada'
                    ? `${String(COBRANCA_DO_PLANO.pontosBase / 100)}% sobre ${emReais(VERBA_DO_PLANO)}`
                    : 'Acima de R$ 1.000.000 a taxa é negociada caso a caso.',
              }}
              rodape="A taxa é cobrada uma vez, antes de as campanhas subirem. Não há assinatura: no mês em que você não investir, não há taxa."
            />

            <p className="text-apoio text-muted">
              Quer entender como a faixa funciona?{' '}
              <Link href="/aprender/o-basico-do-dinheiro/verba-e-taxa" className={elo}>
                São seis minutos de aula
              </Link>
              .
            </p>
          </Card>
        </SecaoDePagina>
      </div>

      {/*
        A barra fica FORA da coluna de leitura: presa nos 720px ela lê como um
        painel flutuando no meio da página, e não como a barra daquela tela.
        O texto continua limitado; só a superfície acompanha o conteúdo.
      */}
      <BarraDeAprovacao
        resumo={
          <>
            {/* Tipografia de título, mas não um cabeçalho: isto resume a
                ação da barra, não abre uma seção do documento. Como heading,
                aparecia na lista de cabeçalhos do leitor de tela como se
                fosse parte do plano. */}
            <span className="block text-titulo-de-card font-medium text-ink">
              {emReais(VERBA_DO_PLANO)} de verba ·{' '}
              {COBRANCA_DO_PLANO.tipo === 'calculada'
                ? `${emReais(COBRANCA_DO_PLANO.aCobrar)} de taxa`
                : 'taxa a combinar'}
            </span>
            {/*
              **O negócio nomeado no ponto da decisão** (ADR-0016 §5), e não na
              moldura, que não existe mais. Um usuário pode ter vários negócios
              — é aqui que campanha sobe na conta errada, e a barra de aprovação
              é o último lugar onde dá para perceber antes de o dinheiro andar.
            */}
            <span className="block">
              Aprovar leva à ativação de <strong className="font-medium">{CONTA.nome}</strong>. Nada
              sobe antes do pagamento.
            </span>
          </>
        }
        primaria={
          <Link
            href="/ativar"
            className="inline-flex items-center gap-2 rounded-controle bg-signal-600 px-6 py-3 text-corpo font-medium text-paper transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-700 active:bg-signal-800 foco-visivel"
          >
            Aprovar o plano
            <Icone de={Avancar} tamanho="acao" />
          </Link>
        }
        secundaria={
          <BotaoDeAjuda variante="secundaria" sobre="Plano de mídia" tipo="verba">
            Pedir um ajuste
          </BotaoDeAjuda>
        }
      />
    </div>
  );
}
