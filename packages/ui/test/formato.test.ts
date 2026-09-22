import { describe, expect, it } from 'vitest';
import { formatarDuracao } from '../src/formato';

describe('formatarDuracao', () => {
  it.each([
    [0, '0 min'],
    [-5, '0 min'],
    [1, '1 min'],
    [12, '12 min'],
    [59, '59 min'],
    [60, '1 h'],
    [90, '1 h 30 min'],
    [108, '1 h 48 min'],
    [120, '2 h'],
    [125, '2 h 5 min'],
  ])('%i minutos vira "%s"', (minutos, esperado) => {
    expect(formatarDuracao(minutos)).toBe(esperado);
  });

  /**
   * O detalhe que denuncia formatação automática: "1 h 0 min" e "0 h 30 min"
   * são tecnicamente corretos e fazem a interface parecer descuidada num lugar
   * onde ninguém esperava.
   */
  it('nunca escreve zero de hora nem zero de minuto', () => {
    for (let m = 1; m <= 600; m += 1) {
      const saida = formatarDuracao(m);
      expect(saida).not.toMatch(/\b0 min\b/);
      expect(saida).not.toMatch(/\b0 h\b/);
    }
  });
});
