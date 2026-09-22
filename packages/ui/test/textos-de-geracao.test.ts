import { describe, expect, it } from 'vitest';
import { ESTRATEGICO, MIDIA } from '../../../apps/cliente/app/(app)/plano/textos-de-geracao';

/**
 * O §10 exige que a falha de streaming **retome de onde parou, nunca
 * reinicie**. Na interface isso é o botão que continua; nos dados, é este
 * invariante: o trecho já recebido tem de ser um prefixo literal do texto
 * completo.
 *
 * Se os dois divergirem — alguém edita o texto completo e esquece o parcial —
 * a tela continua parecendo certa: o botão aparece, o texto cresce, nada
 * quebra. O que acontece é pior e silencioso: o começo é **reescrito** com
 * outro conteúdo, e a pessoa vê o parágrafo que já tinha lido mudar debaixo
 * dela. É o tipo de defeito que só um teste pega.
 */
describe('textos da geração do plano', () => {
  const pares = [
    ['plano estratégico', ESTRATEGICO],
    ['plano de mídia', MIDIA],
  ] as const;

  it.each(pares)('%s: o parcial é prefixo literal do completo', (_nome, texto) => {
    expect(texto.completo.startsWith(texto.parcial)).toBe(true);
  });

  it.each(pares)('%s: o parcial para no meio, não no fim', (_nome, texto) => {
    // Um parcial igual ao completo tornaria o estado de falha indistinguível
    // do de sucesso — e o botão "continuar" não teria o que continuar.
    expect(texto.parcial.length).toBeLessThan(texto.completo.length);
    expect(texto.parcial.length).toBeGreaterThan(0);
  });

  it.each(pares)('%s: sobra texto suficiente para a retomada ser visível', (_nome, texto) => {
    // Menos de 20% restante faria a retomada durar um piscar, e a revisão da
    // tela não conseguiria julgar se ela funciona.
    const restante = 1 - texto.parcial.length / texto.completo.length;
    expect(restante).toBeGreaterThan(0.2);
  });
});
