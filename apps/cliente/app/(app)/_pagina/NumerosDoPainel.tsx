'use client';

import { useState } from 'react';
import {
  PainelDeNumeros,
  SecaoDePagina,
  SeletorDePeriodo,
  PERIODO_PERSONALIZADO,
  type FaixaDeDatas,
} from '@marketize/ui';
import {
  ROTULO_DO_PERIODO,
  emJanela,
  valorEmReais,
  type Campanha,
  type MetricasPorPeriodo,
  type PeriodoDeRelatorio,
} from '@marketize/core/dominio';

/**
 * A segunda faixa do painel único (ADR-0016 §1): "está funcionando?".
 *
 * **Cliente porque o seletor muda os números na hora.** Renderizado no
 * servidor, o filtro seria um controle parado — e o §7 diz que toda tela com
 * número precisa declarar o período dele, o que só vale se dá para trocar.
 *
 * Os dados chegam por prop: `_dados/` é `server-only` e um componente de
 * cliente que o importasse quebraria o build.
 *
 * **Três métricas, não quatro.** A home antiga mostrava verba do mês, custo
 * por resultado, resultados e taxa de gestão. Verba e taxa não respondem a
 * período nenhum — são do ciclo, não da janela —, e colocá-las sob um seletor
 * de 7 dias afirmaria que mudam com ele. As duas vivem em `/configuracoes/cobrancas`,
 * que é a tela da pergunta "quanto eu paguei".
 */
const PERIODOS: Array<{ valor: PeriodoDeRelatorio; rotulo: string }> = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
  { valor: 'mes', rotulo: 'Este mês' },
];

export function NumerosDoPainel({
  campanhas,
  metricasPorPeriodo,
}: {
  campanhas: Campanha[];
  metricasPorPeriodo: MetricasPorPeriodo;
}) {
  const [periodo, setPeriodo] = useState<string>('7dias');
  const [faixa, setFaixa] = useState<FaixaDeDatas>({ de: '', ate: '' });

  // Mesma regra de `ListaDeCampanhas`: sem backend não há recorte por data
  // arbitrária, e a faixa à mão cai nos 30 dias. O seletor continua existindo
  // porque "de quando até quando" é pergunta legítima, e negá-la obrigaria a
  // pessoa a sair da tela.
  const chave: PeriodoDeRelatorio =
    periodo === PERIODO_PERSONALIZADO ? '30dias' : (periodo as PeriodoDeRelatorio);

  const metricas = metricasPorPeriodo[chave];

  const janela =
    periodo === PERIODO_PERSONALIZADO && faixa.de !== '' && faixa.ate !== ''
      ? `de ${faixa.de} até ${faixa.ate}`
      : periodo === PERIODO_PERSONALIZADO
        ? 'escolha as datas'
        : ROTULO_DO_PERIODO[chave];

  // Só o que está no ar: campanha pausada não gastou nesta janela, e somá-la
  // faria o investido não bater com o que a pessoa vê em `/anuncios`.
  const noAr = campanhas.filter((c) => c.estado === 'ativa');

  const gasto = noAr.reduce((soma, c) => soma + valorEmReais(metricas[c.id]?.gasto ?? ''), 0);
  const resultados = noAr.reduce((soma, c) => soma + (metricas[c.id]?.resultados ?? 0), 0);

  /**
   * O custo médio é derivado, não somado.
   *
   * Somar os custos por resultado de cada campanha e dividir por quantas são
   * dá a média das médias, que mente quando uma campanha tem dez vezes mais
   * resultados que a outra. O custo real do período é o dinheiro todo
   * dividido pelos resultados todos.
   */
  const custoPorResultado = resultados > 0 ? gasto / resultados : undefined;

  /**
   * O previsto do mês, somado das campanhas no ar.
   *
   * É o que dá régua ao investido: sozinho, "R$ 373,10" não responde se é
   * muito, pouco, ou quanto falta. Vem das próprias campanhas e não de uma
   * constante — foi assim que a home antiga e o plano de mídia chegaram a
   * mostrar números diferentes para a mesma verba.
   */
  const previsto = noAr.reduce((soma, c) => soma + valorEmReais(c.verba), 0);

  return (
    <SecaoDePagina
      titulo="Seus números"
      acao={
        <SeletorDePeriodo
          opcoes={PERIODOS}
          ativo={periodo}
          aoEscolher={setPeriodo}
          faixa={faixa}
          aoMudarFaixa={setFaixa}
        />
      }
    >
      <PainelDeNumeros
        destaque={{
          valor: emReais(gasto),
          rotulo: `investidos ${emJanela(janela)}`,
          bruto: gasto,
          formato: 'dinheiro' as const,
        }}
        apoio={
          // Sem resultado não há custo por resultado — e "R$ 0,00" ali diria
          // que sai de graça, que é o contrário do que aconteceu. A frase
          // muda de forma, não ganha um travessão no meio.
          resultados === 0 || custoPorResultado === undefined ? (
            <>Ainda sem resultados nesta janela.</>
          ) : (
            <>
              Viraram <strong className="font-medium tabular-nums">{resultados} resultados</strong>,
              a <strong className="font-medium tabular-nums">{emReais(custoPorResultado)}</strong>{' '}
              cada.
            </>
          )
        }
        {...(previsto > 0
          ? {
              medidor: {
                de: Math.round(gasto),
                ate: Math.round(previsto),
                rotulo: 'Do previsto para o mês',
                descricao: `${emReais(gasto)} de ${emReais(previsto)} previstos`,
              },
            }
          : {})}
      />
    </SecaoDePagina>
  );
}

const emReais = (valor: number) =>
  valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
