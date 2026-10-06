import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Card } from './Card';
import { Medidor } from './Medidor';
import { NumeroAnimado, type FormatoDeNumero } from './NumeroAnimado';

/**
 * Um resumo com **um número herói** e o resto como contexto dele.
 *
 * Existe porque uma fileira de métricas de peso igual tem dois defeitos que só
 * aparecem na tela montada:
 *
 * **Ela perde para o que está em volta.** Números soltos sobre o fundo
 * competem com cartões de borda e fundo branco — e o que decide se a campanha
 * continua acaba com menos presença que um atalho para a área de aulas. Era o
 * caso da home: três métricas sobre `mist`, seis cartões logo abaixo.
 *
 * **E ela não diz a relação entre os números.** "R$ 373,10", "86", "R$ 4,34"
 * são a mesma frase cortada em três, e quem lê precisa remontá-la. Para o
 * público que o PRD descreve, remontar é onde se desiste.
 *
 * **Quando não usar.** Onde a comparação lado a lado *é* o ponto, e não há um
 * número que decide — o "Como está entregando" do detalhe de campanha é o
 * exemplo: impressões, cliques e frequência existem para serem lidos juntos
 * quando algo piora. Eleger um herói ali inventaria uma hierarquia que o dado
 * não tem. Congruência é aplicar a mesma pergunta a cada tela, não a mesma
 * forma.
 */
export function PainelDeNumeros({
  destaque,
  apoio,
  medidor,
  rodape,
  className,
}: {
  /**
   * O número que decide.
   *
   * `valor` já formatado, porque a formatação é do domínio. `bruto` e
   * `formato` ligam a contagem — sem o número cru não há como interpolar, e um
   * parser de "R$ 1.248,00" aqui seria o componente desfazendo o trabalho de
   * quem formatou.
   *
   * `formato` é string e não função: função não atravessa de servidor para
   * cliente, e este painel é usado nos dois lados.
   */
  destaque: { valor: string; rotulo: string; bruto?: number; formato?: FormatoDeNumero };
  /**
   * O que o destaque comprou, em uma frase.
   *
   * Frase e não mais métricas: os números aqui têm todos o mesmo tamanho, e é
   * isso que permite lê-los como oração. Tamanhos diferentes na mesma linha
   * dão baseline irregular e quebram em lugares ruins — medido.
   */
  apoio?: ReactNode;
  /** Onde o destaque está dentro de um todo. Sem isto, um valor é número sem régua. */
  medidor?: { de: number; ate: number; rotulo: string; descricao: string };
  rodape?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('flex flex-col gap-5', className)}>
      <div>
        <p className="text-titulo-de-pagina font-semibold text-ink tabular-nums">
          {/*
            Conta quando quem chama der o número cru. É o que faz a troca de
            período mostrar a direção antes de a pessoa ler o valor novo —
            resposta a ação, que é o que o §1.8 permite.
          */}
          {destaque.bruto !== undefined && destaque.formato !== undefined ? (
            <NumeroAnimado valor={destaque.bruto} formato={destaque.formato} />
          ) : (
            destaque.valor
          )}
        </p>
        <p className="mt-1 text-apoio text-muted">{destaque.rotulo}</p>
      </div>

      {apoio !== undefined ? <p className="max-w-[62ch] text-corpo text-ink">{apoio}</p> : null}

      {medidor !== undefined ? (
        <Medidor
          rotulo={medidor.rotulo}
          de={medidor.de}
          ate={medidor.ate}
          descricao={medidor.descricao}
        />
      ) : null}

      {rodape}
    </Card>
  );
}
