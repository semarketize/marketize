import { describe, expect, it } from 'vitest';
import {
  marcadorDoSistema,
  quandoNaLista,
  rotuloDoDia,
  telefoneLegivel,
} from '../app/(app)/suporte/tempo';
import { semMarcas } from '../app/(app)/suporte/TextoDoWhatsApp';

// 03/11/2026, 15h em Brasília.
const AGORA = new Date('2026-11-03T18:00:00Z');

describe('a hora da aba Suporte, em Brasília', () => {
  it('hoje mostra a hora; ontem, "Ontem"; antes, o dia', () => {
    expect(quandoNaLista('2026-11-03T17:02:00Z', AGORA)).toBe('14:02');
    expect(quandoNaLista('2026-11-02T13:00:00Z', AGORA)).toBe('Ontem');
    expect(quandoNaLista('2026-10-15T20:00:00Z', AGORA)).toBe('15/10');
    expect(quandoNaLista('2025-10-15T20:00:00Z', AGORA)).toBe('15/10/25');
  });

  /**
   * 01h30 de 03/11 em UTC ainda é 02/11 em Brasília. Pelo dia do navegador
   * (ou do servidor, em UTC), essa mensagem apareceria como "hoje".
   */
  it('o dia é o de Brasília, não o de UTC', () => {
    expect(rotuloDoDia('2026-11-03T01:30:00Z', AGORA)).toBe('Ontem');
    expect(rotuloDoDia('2026-11-03T12:00:00Z', AGORA)).toBe('Hoje');
    expect(rotuloDoDia('2026-10-15T20:00:00Z', AGORA)).toBe('15 de outubro');
  });
});

describe('as marcas do WhatsApp na prévia', () => {
  it('tira *negrito*, _itálico_ e ~riscado~, e deixa asterisco solto em paz', () => {
    expect(semMarcas('Digite o *CPF* do _titular_ ~já~')).toBe('Digite o CPF do titular já');
    expect(semMarcas('2 * 3 = 6')).toBe('2 * 3 = 6');
    expect(semMarcas('*1-* Claro Móvel *2-* Claro Tv')).toBe('1- Claro Móvel 2- Claro Tv');
  });
});

describe('o telefone e o marcador', () => {
  it('formata número brasileiro de celular e de fixo, e deixa os outros como vieram', () => {
    expect(telefoneLegivel('+5511999910621')).toBe('+55 11 99991-0621');
    expect(telefoneLegivel('+557140205353')).toBe('+55 71 4020-5353');
    expect(telefoneLegivel('+16505551234')).toBe('+16505551234');
  });

  it('reconhece o que o agente gravou como marcador do sistema', () => {
    expect(marcadorDoSistema('[sistema: link de cadastro enviado numa mensagem separada]')).toBe(
      'link de cadastro enviado numa mensagem separada',
    );
    expect(marcadorDoSistema('Oi! Tudo bem?')).toBeUndefined();
  });
});
