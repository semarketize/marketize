'use client';

import { useState } from 'react';
import {
  Abas,
  BlocoDoAgente,
  Card,
  Icone,
  LinhaDoTempo,
  Metrica,
  Miniatura,
  NadaPendente,
  PERIODO_PERSONALIZADO,
  PainelDeNumeros,
  SecaoDePagina,
  SeletorDePeriodo,
  TituloDeCard,
  cn,
  type Aba,
  type EventoDaLinha,
  type FaixaDeDatas,
} from '@marketize/ui';
import { Automatico, Descendo, Rejeitado, Subindo } from '@marketize/ui/icones';
import {
  ROTULO_DO_PERIODO,
  emJanela,
  diagnosticar,
  type Criativo,
  type MetricasPorPeriodo,
  leiturasDe,
  valorEmReais,
  type Campanha,
  type MetricasDoPeriodo,
  type PeriodoDeRelatorio,
} from '@marketize/core/dominio';
import { TrocarCriativo } from './ControlesDaCampanha';

const HISTORICO: EventoDaLinha[] = [
  {
    id: 'h1',
    titulo: 'Verba diária aumentada para R$ 32,00',
    quando: 'há 2 horas',
    tom: 'agente',
    icone: Automatico,
    detalhe:
      'Custo por resultado 12% abaixo da meta por três dias seguidos. Dentro do envelope de ajuste de ±20%, então executou sem aprovação.',
  },
  {
    id: 'h2',
    titulo: 'Sugestão de trocar o criativo',
    quando: 'ontem',
    tom: 'bloqueado',
    icone: Rejeitado,
    detalhe:
      'O agente propôs usar "Café e pão de queijo". Por iniciativa dele, trocar criativo não executa sozinho — virou sugestão, e basta um clique seu para aplicar.',
  },
  {
    id: 'h3',
    titulo: 'Você aprovou o plano de mídia',
    quando: 'há 3 dias',
    tom: 'pessoa',
    detalhe: 'R$ 1.200,00 alocados nesta campanha, 60% da verba do mês.',
  },
  {
    id: 'h4',
    titulo: 'Campanha entrou no ar',
    quando: 'há 3 dias',
    tom: 'sistema',
    detalhe: 'Subiu 4 minutos depois da confirmação do pagamento da taxa de gestão.',
  },
];

const PERIODOS = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
  { valor: 'mes', rotulo: 'Este mês' },
];

/**
 * O mesmo período, dito dentro de uma frase.
 *
 * `ROTULO_DO_PERIODO` serve ao apoio de uma métrica, onde "últimos 7 dias" é
 * exatamente o que se quer ler. Numa frase ele precisa de preposição, e a
 * preposição muda com o período — "Nos últimos 7 dias", mas "Hoje" e "Neste
 * mês". Capitalizar o rótulo e emendar produziria "Últimos 7 dias, a campanha
 * alcançou", que ninguém escreve.
 */
const EM_FRASE: Record<PeriodoDeRelatorio, string> = {
  hoje: 'Hoje',
  '7dias': 'Nos últimos 7 dias',
  '30dias': 'Nos últimos 30 dias',
  mes: 'Neste mês',
};

const porcento = (fracao: number) =>
  `${(fracao * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

/**
 * Arquétipo "detalhe com métrica" (fluxo-e-navegacao.md §8).
 *
 * Abas, e não tudo empilhado: as três leituras — como vai, o que o agente fez,
 * o que está rodando — são perguntas diferentes feitas em momentos diferentes.
 * Empilhar as três obrigaria a rolar por duas para achar a terceira, e a
 * primeira é a que se consulta todo dia.
 *
 * O contador na aba de atividade existe porque ali há coisa esperando por
 * você; nas outras não há, e contador em aba sem pendência é enfeite.
 */
/*
  Métricas e criativos chegam por prop: este é um componente de cliente, e
  importar a fonte aqui a arrastaria para o bundle do navegador. A página busca
  em `_dados/` e passa para baixo.
*/
export function Detalhe({
  campanha,
  metricasPorPeriodo,
  aprovados,
}: {
  campanha: Campanha;
  metricasPorPeriodo: MetricasPorPeriodo;
  /** Só os criativos aprovados — é entre eles que a troca escolhe. */
  aprovados: Criativo[];
}) {
  const [aba, setAba] = useState('desempenho');

  const abas: Aba[] = [
    { id: 'desempenho', rotulo: 'Desempenho' },
    { id: 'atividade', rotulo: 'O que o agente fez', contador: 1 },
    { id: 'criativo', rotulo: 'Criativo' },
  ];

  return (
    <Abas rotulo="Detalhes da campanha" abas={abas} ativa={aba} aoTrocar={setAba}>
      {aba === 'desempenho' ? (
        <Desempenho campanha={campanha} metricasPorPeriodo={metricasPorPeriodo} />
      ) : null}

      {aba === 'atividade' ? (
        <LinhaDoTempo rotulo="Histórico da campanha" eventos={HISTORICO} />
      ) : null}

      {aba === 'criativo' ? <AbaDoCriativo campanha={campanha} aprovados={aprovados} /> : null}
    </Abas>
  );
}

/**
 * Os números, em dois andares.
 *
 * **O de cima responde "valeu a pena?"** — é o que se olha todo dia e o que
 * decide se a campanha continua. **O de baixo responde "por quê?"** — é o que
 * se olha quando o de cima piora, e sozinho ele não decide nada.
 *
 * Empilhar os oito num andar só apagaria a diferença: oito números do mesmo
 * tamanho comunicam que os oito importam igual, e o dono da padaria passaria
 * o mesmo tempo lendo "impressões" e "custo por resultado". A hierarquia é o
 * conteúdo aqui, não o enfeite.
 */
function Desempenho({
  campanha,
  metricasPorPeriodo,
}: {
  campanha: Campanha;
  metricasPorPeriodo: MetricasPorPeriodo;
}) {
  const [periodo, setPeriodo] = useState<string>('7dias');
  const [faixa, setFaixa] = useState<FaixaDeDatas>({ de: '', ate: '' });

  const chave: PeriodoDeRelatorio =
    periodo === PERIODO_PERSONALIZADO ? '30dias' : (periodo as PeriodoDeRelatorio);

  const metricas = metricasPorPeriodo[chave][campanha.id];
  const janela =
    periodo === PERIODO_PERSONALIZADO ? 'no período escolhido' : ROTULO_DO_PERIODO[chave];

  /**
   * Campanha em revisão não tem desempenho — tem espera. Mostrar oito zeros
   * aqui seria a tela afirmando que a campanha rodou e não deu em nada, que é
   * o oposto do que aconteceu.
   */
  if (campanha.estado === 'em_revisao' || metricas === undefined) {
    return (
      <NadaPendente
        titulo="Ainda não há números"
        descricao="Esta campanha está em revisão e não foi ao ar. Os números aparecem aqui assim que ela começar a rodar."
      />
    );
  }

  const leituras = leiturasDe(metricas);
  const entregou = metricas.impressoes > 0;

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-secao font-semibold text-ink">Resultado</h2>
          <SeletorDePeriodo
            opcoes={PERIODOS}
            ativo={periodo}
            aoEscolher={setPeriodo}
            faixa={faixa}
            aoMudarFaixa={setFaixa}
          />
        </div>

        {/*
          O primeiro andar ganha a forma com herói, como a home e o
          gerenciador: o gasto é o que decide, e os outros três explicam o que
          ele comprou.

          O **segundo** andar — "Como está entregando", abaixo — continua com
          quatro números de peso igual, e isso é decisão, não esquecimento:
          impressões, cliques e frequência existem para serem lidos **juntos**
          quando algo piora. Eleger um herói ali inventaria uma hierarquia que
          o dado não tem. Congruência é fazer a mesma pergunta em cada tela,
          não impor a mesma forma.
        */}
        <section aria-label={`Resultado da campanha — ${janela}`}>
          <PainelDeNumeros
            destaque={{
              valor: metricas.gasto,
              rotulo: `gastos ${emJanela(janela)}`,
              bruto: valorEmReais(metricas.gasto),
              formato: 'dinheiro',
            }}
            apoio={
              metricas.resultados > 0 ? (
                <>
                  Viraram{' '}
                  <strong className="font-medium tabular-nums">
                    {metricas.resultados} resultados
                  </strong>
                  , a{' '}
                  <strong className="font-medium tabular-nums">{metricas.custoPorResultado}</strong>{' '}
                  cada
                  {metricas.variacao === undefined ? null : (
                    <>
                      {' '}
                      —{' '}
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 font-medium tabular-nums',
                          metricas.variacao.leitura === 'boa' ? 'text-aprovado' : 'text-rejeitado',
                        )}
                      >
                        <Icone
                          de={metricas.variacao.sentido === 'subiu' ? Subindo : Descendo}
                          tamanho="inline"
                        />
                        {metricas.variacao.sentido === 'subiu' ? '+' : '−'}
                        {metricas.variacao.valor}
                      </span>
                    </>
                  )}
                  .
                </>
              ) : (
                <>Ainda sem resultados nesta janela.</>
              )
            }
            medidor={{
              de: Math.round(valorEmReais(metricas.gasto)),
              ate: Math.round(valorEmReais(campanha.verba)),
              rotulo: 'Do previsto',
              descricao: `${metricas.gasto} de ${campanha.verba} previstos`,
            }}
            {...(metricas.alcance > 0
              ? {
                  rodape: (
                    <p className="border-t border-line pt-4 text-apoio text-muted">
                      Apareceu para{' '}
                      <strong className="font-medium text-ink tabular-nums">
                        {metricas.alcance.toLocaleString('pt-BR')} pessoas
                      </strong>
                      .
                    </p>
                  ),
                }
              : {})}
          />
        </section>
      </div>

      <LeituraDoAgente
        campanha={campanha}
        metricas={metricas}
        janela={janela}
        emFrase={periodo === PERIODO_PERSONALIZADO ? 'No período escolhido' : EM_FRASE[chave]}
      />

      {/*
        O segundo andar só existe quando houve entrega. Frequência de 0,0 e
        CTR de 0% numa campanha que ainda não apareceu para ninguém não são
        diagnóstico nenhum — são divisão por zero vestida de número.
      */}
      {entregou ? (
        <SecaoDePagina
          titulo="Como está entregando"
          descricao="Os números que explicam o resultado acima. Servem para saber onde mexer quando algo piora."
        >
          <section aria-label="Entrega da campanha" className="grade-de-cartoes">
            <Metrica
              rotulo="Impressões"
              valor={metricas.impressoes.toLocaleString('pt-BR')}
              apoio="vezes que o anúncio apareceu"
            />
            <Metrica
              rotulo="Frequência"
              valor={`${leituras.frequencia.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×`}
              apoio="vezes que a mesma pessoa viu"
            />
            <Metrica
              rotulo="Cliques"
              valor={metricas.cliques.toLocaleString('pt-BR')}
              apoio={`${porcento(leituras.ctr)} de quem viu`}
            />
            <Metrica
              rotulo="Viraram contato"
              valor={leituras.conversao > 0 ? porcento(leituras.conversao) : '—'}
              apoio="de quem clicou"
            />
          </section>
        </SecaoDePagina>
      ) : null}
    </div>
  );
}

/**
 * O resumo estratégico — o que aconteceu, em uma frase, e o que dá para
 * melhorar, quando há o que melhorar.
 *
 * **`BlocoDoAgente` e não um `Card` comum.** Este texto é conclusão, não
 * dado: ele afirma uma causa ("o custo subiu *porque* o anúncio está se
 * repetindo"), e quem afirma é o Gestor de Mídia. O ADR-0005 é explícito em
 * que saber o que veio da máquina é requisito de confiança — e num produto
 * que pede para alguém entregar verba a um agente, esconder a autoria de um
 * diagnóstico seria o pior lugar para começar.
 *
 * **O bloco "o que dá para melhorar" some quando não há nada.** Uma seção de
 * melhorias sempre presente obriga a inventar uma — e conselho inventado
 * gasta a confiança que o resto da tela está construindo. Quando está tudo
 * bem, o texto diz que está tudo bem, com os números que sustentam isso.
 */
function LeituraDoAgente({
  campanha,
  metricas,
  janela,
  emFrase,
}: {
  campanha: Campanha;
  metricas: MetricasDoPeriodo;
  janela: string;
  /** O período com a preposição certa, para abrir a frase. */
  emFrase: string;
}) {
  const leituras = leiturasDe(metricas);
  const diagnostico = diagnosticar(metricas);
  const gastou = valorEmReais(metricas.gasto) > 0;

  return (
    <BlocoDoAgente agente="Gestor de Mídia" quando="atualizado há 2 horas">
      <div className="flex flex-col gap-4">
        <TituloDeCard como="h2">O que está acontecendo</TituloDeCard>

        <p className="max-w-[62ch] text-corpo text-ink">
          {!gastou ? (
            <>
              A campanha está no ar, mas ainda não gastou nada {janela}. Nos primeiros dias a
              plataforma testa públicos antes de acelerar.
            </>
          ) : metricas.resultados === 0 ? (
            <>
              {emFrase}, a campanha apareceu para{' '}
              <strong className="font-medium tabular-nums">
                {metricas.alcance.toLocaleString('pt-BR')}
              </strong>{' '}
              pessoas e consumiu{' '}
              <strong className="font-medium tabular-nums">{metricas.gasto}</strong>, sem nenhum
              contato até agora.
            </>
          ) : (
            <>
              {emFrase}, a campanha alcançou{' '}
              <strong className="font-medium tabular-nums">
                {metricas.alcance.toLocaleString('pt-BR')}
              </strong>{' '}
              pessoas e trouxe{' '}
              <strong className="font-medium tabular-nums">{metricas.resultados}</strong>{' '}
              {metricas.resultados === 1 ? 'contato' : 'contatos'}, a{' '}
              <strong className="font-medium tabular-nums">{metricas.custoPorResultado}</strong>{' '}
              cada
              {metricas.variacao !== undefined
                ? ` — ${metricas.variacao.valor} ${
                    metricas.variacao.sentido === 'desceu' ? 'mais barato' : 'mais caro'
                  } que no período anterior`
                : ''}
              .
            </>
          )}
        </p>

        {diagnostico !== undefined ? (
          <div className="flex flex-col gap-2 border-t border-signal-200 pt-4">
            <TituloDeCard como="h3">O que dá para melhorar</TituloDeCard>
            <p className="max-w-[62ch] text-corpo text-ink">{diagnostico.achado}</p>
            <p className="max-w-[62ch] text-apoio text-ink">{diagnostico.saida}</p>
          </div>
        ) : metricas.impressoes > 0 ? (
          <p className="max-w-[62ch] border-t border-signal-200 pt-4 text-apoio text-ink">
            Nada travando a campanha agora: cada pessoa viu o anúncio{' '}
            {leituras.frequencia.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes e{' '}
            {porcento(leituras.ctr)} de quem viu clicou — os dois dentro do esperado para anúncio de
            bairro. Se mexer em algo, que seja na verba.
          </p>
        ) : null}
      </div>

      <p className="sr-only">Leitura sobre a campanha {campanha.nome}.</p>
    </BlocoDoAgente>
  );
}

/**
 * A prévia do que está no ar, do tamanho que dá para julgar.
 *
 * A miniatura de 80px da lista serve para **reconhecer** a campanha; aqui a
 * pergunta é outra — "esta arte está boa?" —, e ninguém responde isso num
 * quadrado do tamanho de um polegar.
 */
function AbaDoCriativo({ campanha, aprovados }: { campanha: Campanha; aprovados: Criativo[] }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-6 amplo:flex-row amplo:items-start">
        <div className="w-full max-w-96 shrink-0">
          <Miniatura
            src={campanha.criativo}
            alt={`Criativo em uso na campanha ${campanha.nome}`}
            proporcao="quadrado"
          />
        </div>

        <Card className="flex min-w-0 flex-1 flex-col gap-4">
          <TituloDeCard como="h2">O anúncio que está rodando</TituloDeCard>

          <dl className="flex flex-col gap-3">
            <Linha rotulo="Onde aparece" valor={`anúncios ${campanha.plataforma}`} />
            <Linha rotulo="Formato" valor="Imagem quadrada, feed e stories" />
            <Linha rotulo="Verba prevista" valor={campanha.verba} />
            <Linha
              rotulo="Quem montou"
              valor={campanha.criadaPorAgente ? 'Gestor de Mídia' : 'Você'}
            />
          </dl>
        </Card>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-[52ch]">
          {/* Direto no painel da aba, sem seção entre ele e o h1 da
              página: o degrau que falta é o do meio. */}
          <TituloDeCard como="h2">Quer trocar este criativo?</TituloDeCard>
          <p className="mt-1 text-apoio text-muted">
            Escolha entre os aprovados e a troca vale na hora. Dá para desfazer — a arte anterior
            continua na biblioteca.
          </p>
        </div>
        <TrocarCriativo aprovados={aprovados} />
      </Card>
    </div>
  );
}

/** Par rótulo/valor numa `<dl>` — é descrição, não tabela de duas colunas. */
function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3 last:border-b-0 last:pb-0">
      <dt className="text-apoio text-muted">{rotulo}</dt>
      <dd className="text-corpo text-ink tabular-nums">{valor}</dd>
    </div>
  );
}
