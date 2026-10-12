import { describe, expect, it } from 'vitest';
import { grafiasDoNumero, telefoneDigitado } from '../src/telefone';

describe('número digitado por quem está no site', () => {
  it('sem código do país, é do Brasil: o DDD não vira código de outro país', () => {
    expect(telefoneDigitado('(31) 99999-8888')).toBe('+5531999998888');
    expect(telefoneDigitado('31 9999-8888')).toBe('+553199998888');
    expect(telefoneDigitado('31999998888')).toBe('+5531999998888');
  });

  it('com o 55 na frente, mantém', () => {
    expect(telefoneDigitado('+55 31 99999-8888')).toBe('+5531999998888');
    expect(telefoneDigitado('5531999998888')).toBe('+5531999998888');
  });

  it('o zero do DDD de operadora sai', () => {
    expect(telefoneDigitado('031 99999-8888')).toBe('+5531999998888');
  });

  it('o que não tem tamanho de telefone é recusado', () => {
    expect(() => telefoneDigitado('9999-8888')).toThrow();
    expect(() => telefoneDigitado('')).toThrow();
    expect(() => telefoneDigitado('abc')).toThrow();
  });
});

describe('as duas grafias do celular brasileiro', () => {
  it('com o 9, também procura sem — é como o WhatsApp guarda muitos números antigos', () => {
    expect(grafiasDoNumero('+5531999998888')).toEqual(['+5531999998888', '+553199998888']);
  });

  it('sem o 9, também procura com', () => {
    expect(grafiasDoNumero('+553199998888')).toEqual(['+553199998888', '+5531999998888']);
  });

  it('fixo e número de fora do Brasil têm uma grafia só', () => {
    expect(grafiasDoNumero('+553133334444')).toEqual(['+553133334444']);
    expect(grafiasDoNumero('+14155550100')).toEqual(['+14155550100']);
  });
});

describe('do jeito que o cliente escreve', () => {
  it('qualquer pontuação, com ou sem 55, com ou sem zero: o mesmo número', () => {
    const esperado = '+5575992010016';
    for (const escrito of [
      '75992010016',
      '75 99201-0016',
      '(75) 99201-0016',
      '(75)99201-0016',
      '75 9 9201 0016',
      '075 99201-0016',
      '+55 75 99201-0016',
      '55 75 99201-0016',
      '5575992010016',
    ]) {
      expect(telefoneDigitado(escrito)).toBe(esperado);
    }
  });
});
