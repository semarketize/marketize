import { FAIXAS } from '@marketize/core/taxa';

/**
 * A tabela da taxa, escrita a partir de `FAIXAS` — nunca à mão.
 *
 * É a falha crítica 2 do AI-SPEC: um texto que diz 20% enquanto o código cobra
 * 15% faz o agente prometer um preço que o PIX desmente. Gerando daqui, os
 * dois só divergem se alguém mudar o código, e aí o texto muda junto.
 *
 * O resultado é estável entre chamadas — mesma entrada, mesma string —, o que
 * importa porque ele mora no prompt cacheado.
 */
export function tabelaDaTaxa(): string {
  // `FAIXAS` vem em ordem decrescente de piso; a pessoa lê de baixo para cima.
  const crescente = [...FAIXAS].reverse();

  return crescente
    .map((faixa, indice) => {
      const proxima = crescente[indice + 1];
      const quanto =
        faixa.pontosBase === undefined ? 'negociado caso a caso' : `${faixa.pontosBase / 100}%`;

      if (proxima === undefined) return `- A partir de ${reais(faixa.piso)} no mês: ${quanto}`;
      if (faixa.piso === 0) return `- Abaixo de ${reais(proxima.piso)} no mês: ${quanto}`;
      return `- De ${reais(faixa.piso)} a ${reais(proxima.piso - 100)} no mês: ${quanto}`;
    })
    .join('\n');
}

/** Centavos inteiros para "R$ 2.000", sem casas quando são zero. */
function reais(centavos: number): string {
  const valor = centavos / 100;
  const inteiro = Number.isInteger(valor);
  return `R$ ${valor.toLocaleString('pt-BR', {
    minimumFractionDigits: inteiro ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
