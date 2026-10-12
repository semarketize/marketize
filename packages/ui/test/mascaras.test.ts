import { describe, expect, it } from 'vitest';
import {
  centavosDe,
  mascaraDeDinheiro,
  mascaraDeDocumento,
  mascaraDeTelefone,
} from '../src/mascaras';

/**
 * O separador entre "R$" e o número é **espaço não-quebrável** (U+00A0), não
 * espaço comum.
 *
 * Quem produz é o `toLocaleString` com `style: 'currency'`, e está certo: ele
 * impede que "R$" termine uma linha e o valor comece a seguinte, que é onde um
 * número de dinheiro deixa de ser legível. O teste precisa do mesmo caractere
 * — comparar com espaço comum falha mostrando duas strings idênticas na tela,
 * que é o tipo de erro que custa meia hora.
 */
const NBSP = '\u00A0';

describe('mascaraDeDinheiro', () => {
  /**
   * Os dígitos entram pela direita e a vírgula se move: é o comportamento de
   * caixa eletrônico e de aplicativo de banco, que é o que este público já
   * conhece.
   */
  it('a vírgula se move conforme os dígitos entram', () => {
    expect(mascaraDeDinheiro('5')).toBe(`R$${NBSP}0,05`);
    expect(mascaraDeDinheiro('50')).toBe(`R$${NBSP}0,50`);
    expect(mascaraDeDinheiro('500')).toBe(`R$${NBSP}5,00`);
    expect(mascaraDeDinheiro('50000')).toBe(`R$${NBSP}500,00`);
  });

  /** O §3 (Postel): quem colou "R$ 1.200,00" escreveu certo. */
  it('aceita o que já vem formatado, sem reclamar', () => {
    expect(mascaraDeDinheiro('R$ 1.200,00')).toBe(`R$${NBSP}1.200,00`);
  });

  /**
   * Vazio devolve vazio, não "R$ 0,00": zero é um valor que alguém pode ter
   * escrito de propósito, e inventá-lo faria o placeholder sumir antes de a
   * pessoa digitar.
   */
  it('campo vazio continua vazio', () => {
    expect(mascaraDeDinheiro('')).toBe('');
    expect(mascaraDeDinheiro('abc')).toBe('');
  });
});

describe('centavosDe', () => {
  it('devolve centavos inteiros, nunca reais decimais', () => {
    expect(centavosDe(`R$${NBSP}500,00`)).toBe(50_000);
    expect(centavosDe('R$ 1.234,56')).toBe(123_456);
  });

  it('sem dígito, sem número', () => {
    expect(centavosDe('')).toBeUndefined();
    expect(centavosDe('R$')).toBeUndefined();
  });
});

describe('mascaraDeTelefone', () => {
  /**
   * A máscara cresce com o digitado em vez de mostrar o esqueleto inteiro:
   * `(__) _____-____` promete um formato antes de a pessoa escolher entre
   * fixo e celular.
   */
  it('cresce conforme os dígitos, sem esqueleto', () => {
    expect(mascaraDeTelefone('31')).toBe('31');
    expect(mascaraDeTelefone('3199')).toBe('(31) 99');
    expect(mascaraDeTelefone('3199998888')).toBe('(31) 9999-8888');
    expect(mascaraDeTelefone('31999998888')).toBe('(31) 99999-8888');
  });

  it('para no 11º dígito', () => {
    expect(mascaraDeTelefone('319999988887777')).toBe('(31) 99999-8888');
  });

  /**
   * A pessoa escreve o número do jeito dela — ou cola do contato, que vem com
   * +55. Cortar nos 11 primeiros dígitos transformava "+55 75 99201-0016" em
   * "(55) 75992-0100", e o código ia para o número errado.
   */
  it('tira o +55 de quem cola o número com o código do país', () => {
    expect(mascaraDeTelefone('+55 75 99201-0016')).toBe('(75) 99201-0016');
    expect(mascaraDeTelefone('5575992010016')).toBe('(75) 99201-0016');
    expect(mascaraDeTelefone('+55 31 9999-8888')).toBe('(31) 9999-8888');
  });

  it('tira o zero de quem digita o DDD como em ligação interurbana', () => {
    expect(mascaraDeTelefone('075 99201-0016')).toBe('(75) 99201-0016');
    expect(mascaraDeTelefone('(075) 992010016')).toBe('(75) 99201-0016');
  });

  it('não confunde o DDD 55 com o código do país', () => {
    expect(mascaraDeTelefone('55 99999-8888')).toBe('(55) 99999-8888');
    expect(mascaraDeTelefone('+55 55 99999-8888')).toBe('(55) 99999-8888');
  });
});

describe('mascaraDeDocumento', () => {
  /** Um campo só: o próprio número diz se é CPF ou CNPJ (ADR-0014). */
  it('vira CPF até 11 dígitos e CNPJ a partir do 12º', () => {
    expect(mascaraDeDocumento('12345678901')).toBe('123.456.789-01');
    expect(mascaraDeDocumento('12345678000190')).toBe('12.345.678/0001-90');
  });
});
