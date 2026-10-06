import { Card, Icone, Medidor, Selo } from '@marketize/ui';
import { Fee } from '@marketize/ui/icones';
import { faixaDe, incentivoDeFaixa } from '@marketize/core/taxa';
import type { CicloDeInvestimento, VerbaSemTaxa } from '@marketize/core/dominio';

/**
 * Onde a conta está na tabela de faixas — ADR-0009.
 *
 * **Fora da seção "Resumo", e isso é deliberado.** O resumo responde "como as
 * campanhas foram" num período que a pessoa escolhe: hoje, 7 dias, 30 dias.
 * Isto responde "quanto estou investindo e quanto pago por isso" no **ciclo**,
 * que é sempre o mês calendário. Um bloco de mês dentro de uma seção com
 * seletor de período faria o seletor parecer governá-lo.
 *
 * **Componente de servidor.** Não há estado: o ciclo vem de cima e o cálculo é
 * puro. `incentivoDeFaixa` é quem decide se há algo a sugerir, aqui como no
 * assistente — duas telas perguntando à mesma função é o que garante que elas
 * não divirjam.
 */
export function FaixaDoMes({ ciclo, saldo }: { ciclo: CicloDeInvestimento; saldo?: VerbaSemTaxa }) {
  const declarado = ciclo.acumuladoTaxavel + ciclo.saldoConsumido;
  const faixa = faixaDe(declarado);

  const incentivo = incentivoDeFaixa({
    acumuladoTaxavel: ciclo.acumuladoTaxavel,
    saldoConsumido: ciclo.saldoConsumido,
    saldoDisponivel: saldo?.valor ?? 0,
  });

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-secao font-semibold text-ink">
          Investimento de {ciclo.competencia.toLowerCase()}
        </h2>

        {/*
          Selo e não só texto: a faixa é o número que decide quanto a pessoa
          paga, e ela precisa se destacar do resto da linha. `neutro` porque
          estar numa faixa não é bom nem ruim — é onde a conta está.
        */}
        <Selo tom="neutro">
          {faixa === undefined ? 'Faixa negociada' : `Faixa de ${String(faixa / 100)}%`}
        </Selo>
      </div>

      {/*
        A barra só existe quando há degrau à frente que valha a pena. Sem alvo,
        ela mediria progresso rumo a um lugar que ninguém quer alcançar — e uma
        barra quase cheia sugere que falta pouco para *algo bom*, o que seria a
        tela mentindo.
      */}
      {incentivo !== undefined ? (
        <div className="flex flex-col gap-3">
          <Medidor
            rotulo="Caminho até a próxima faixa"
            de={declarado}
            ate={incentivo.limiar}
            descricao={`${emReais(declarado)} de ${emReais(incentivo.limiar)}`}
          />

          <p className="max-w-[62ch] text-apoio text-muted">
            Faltam{' '}
            <span className="font-medium text-ink tabular-nums">{emReais(incentivo.falta)}</span>{' '}
            para a faixa de {String(incentivo.pontosBase / 100)}%. Ela vale para o mês inteiro,
            então você pagaria{' '}
            <span className="font-medium text-ink tabular-nums">{emReais(incentivo.economia)}</span>{' '}
            a menos investindo mais.
          </p>
        </div>
      ) : (
        <p className="max-w-[62ch] text-apoio text-muted">
          <span className="font-medium text-ink tabular-nums">{emReais(declarado)}</span> declarados
          este mês, com a taxa de gestão de{' '}
          <span className="font-medium text-ink tabular-nums">{emReais(ciclo.jaPago)}</span> já
          paga.
        </p>
      )}

      {saldo !== undefined && saldo.valor > 0 ? (
        <div className="flex items-start gap-3 rounded-campo bg-mist px-4 py-3">
          <Icone de={Fee} tamanho="acao" className="mt-0.5 shrink-0 text-signal-600" />
          <p className="text-apoio text-ink">
            {/*
              "crédito de verba" e não "verba sem taxa": o segundo descreve o
              efeito e exige entender a taxa primeiro. "Crédito" é palavra que
              este público já usa, e "de verba" é o que impede a leitura de que
              vira dinheiro — que é exatamente o que ele **não** faz.
            */}
            <span className="font-medium tabular-nums">{emReais(saldo.valor)}</span> de crédito de
            verba — {saldo.origem.toLowerCase()}, com a gestão já paga.{' '}
            {/* A validade em data, não em "expira em 90 dias": prazo relativo
                obriga a pessoa a fazer a conta, e é a conta que ela não faz. */}
            <span className="text-muted">Vale até {saldo.validoAte}.</span>
          </p>
        </div>
      ) : null}
    </Card>
  );
}

/** Centavos para o texto que a pessoa lê. */
function emReais(valor: number): string {
  return (valor / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}
