import { describe, expect, it } from 'vitest';
import { documentoValido } from '../src/documento';

describe('CPF e CNPJ pelos dígitos verificadores', () => {
  it('aceita CPF válido, com ou sem pontuação', () => {
    expect(documentoValido('529.982.247-25', 'cpf')).toBe(true);
    expect(documentoValido('52998224725', 'cpf')).toBe(true);
  });

  it('recusa CPF com um algarismo trocado, repetido ou incompleto', () => {
    expect(documentoValido('529.982.247-26', 'cpf')).toBe(false);
    expect(documentoValido('111.111.111-11', 'cpf')).toBe(false);
    expect(documentoValido('529.982.247', 'cpf')).toBe(false);
  });

  it('aceita CNPJ válido e recusa o trocado', () => {
    expect(documentoValido('11.222.333/0001-81', 'cnpj')).toBe(true);
    expect(documentoValido('11.222.333/0001-82', 'cnpj')).toBe(false);
    expect(documentoValido('00.000.000/0000-00', 'cnpj')).toBe(false);
  });

  it('CPF não passa como CNPJ, e vice-versa', () => {
    expect(documentoValido('52998224725', 'cnpj')).toBe(false);
    expect(documentoValido('11222333000181', 'cpf')).toBe(false);
  });
});
