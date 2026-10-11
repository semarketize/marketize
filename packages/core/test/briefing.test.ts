import { describe, expect, it } from 'vitest';
import {
  BRIEFING_VAZIO,
  briefingDe,
  estaCompleto,
  faltando,
  mesclar,
  type Briefing,
} from '../src/briefing';

const ATUAL: Briefing = { ...BRIEFING_VAZIO, nomeDoNegocio: 'Padaria Souza', segmento: 'padaria' };

describe('mesclar', () => {
  it('nulo do modelo não apaga o que a pessoa disse antes', () => {
    const novo = { ...BRIEFING_VAZIO, ondeFica: 'Savassi' };
    expect(mesclar(ATUAL, novo)).toEqual({ ...ATUAL, ondeFica: 'Savassi' });
  });

  it('sem nada novo, não há versão nova', () => {
    expect(mesclar(ATUAL, BRIEFING_VAZIO)).toBeUndefined();
    expect(mesclar(ATUAL, { ...BRIEFING_VAZIO, segmento: 'padaria' })).toBeUndefined();
  });

  it('verba zero é "ainda não sei", não verba', () => {
    expect(mesclar(ATUAL, { ...BRIEFING_VAZIO, verbaMensal: 0 })).toBeUndefined();
  });

  it('texto só de espaço não conta', () => {
    expect(mesclar(ATUAL, { ...BRIEFING_VAZIO, publico: '   ' })).toBeUndefined();
  });
});

describe('faltando', () => {
  it('segue a ordem do questionário', () => {
    expect(faltando(ATUAL).slice(0, 2)).toEqual(['ondeFica', 'raio']);
    expect(estaCompleto(ATUAL)).toBe(false);
  });
});

describe('briefingDe', () => {
  it('lê o que veio do banco e descarta o que tem tipo errado', () => {
    expect(
      briefingDe({ nomeDoNegocio: 'Padaria Souza', verbaMensal: '1200', segmento: 3, outro: 'x' }),
    ).toEqual({ ...BRIEFING_VAZIO, nomeDoNegocio: 'Padaria Souza' });
  });

  it('lixo vira briefing vazio, não exceção', () => {
    expect(briefingDe(null)).toEqual(BRIEFING_VAZIO);
    expect(briefingDe('texto')).toEqual(BRIEFING_VAZIO);
  });
});
