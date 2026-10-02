import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { assinaturaConfere } from '../src/assinatura';

const SEGREDO = 'segredo-do-app';
const CORPO = '{"object":"whatsapp_business_account","entry":[]}';

function assinar(corpo: string, segredo = SEGREDO): string {
  return `sha256=${createHmac('sha256', segredo).update(corpo).digest('hex')}`;
}

describe('assinatura do webhook', () => {
  it('aceita o que a Meta assinou', () => {
    expect(
      assinaturaConfere({ corpoBruto: CORPO, cabecalho: assinar(CORPO), appSecret: SEGREDO }),
    ).toBe(true);
  });

  it('recusa corpo adulterado — é o ataque que a assinatura existe para barrar', () => {
    const cabecalho = assinar(CORPO);
    const adulterado = CORPO.replace('entry":[]', 'entry":[{"id":"injetado"}]');

    expect(assinaturaConfere({ corpoBruto: adulterado, cabecalho, appSecret: SEGREDO })).toBe(
      false,
    );
  });

  it('recusa assinatura feita com outro segredo', () => {
    expect(
      assinaturaConfere({
        corpoBruto: CORPO,
        cabecalho: assinar(CORPO, 'segredo-de-outro-app'),
        appSecret: SEGREDO,
      }),
    ).toBe(false);
  });

  it.each([
    ['ausente', undefined],
    ['nulo', null],
    ['vazio', ''],
    ['sem o prefixo sha256=', createHmac('sha256', SEGREDO).update(CORPO).digest('hex')],
    [
      'com prefixo de outro algoritmo',
      `sha1=${createHmac('sha1', SEGREDO).update(CORPO).digest('hex')}`,
    ],
    ['truncada', assinar(CORPO).slice(0, 20)],
    ['não hexadecimal', 'sha256=zzzz'],
  ])('recusa cabeçalho %s', (_, cabecalho) => {
    expect(assinaturaConfere({ corpoBruto: CORPO, cabecalho, appSecret: SEGREDO })).toBe(false);
  });

  it('o corpo bruto importa: reserializar o JSON quebra a assinatura', () => {
    // O erro que mais custa tempo nessa integração, preso aqui para ninguém
    // "arrumar" o endpoint passando o objeto já desserializado.
    //
    // O caso é com acento de propósito: a Meta manda o acento escapado, e
    // `JSON.parse` seguido de `JSON.stringify` devolve o caractere literal.
    // Mesmo significado, bytes diferentes, assinatura inválida — e num produto
    // em português o acento aparece no primeiro nome de cliente que chegar.
    const comAcento = '{"contacts":[{"profile":{"name":"Jo\\u00e3o"}}]}';
    const cabecalho = assinar(comAcento);
    const reserializado = JSON.stringify(JSON.parse(comAcento) as unknown);

    expect(reserializado).not.toBe(comAcento);
    expect(assinaturaConfere({ corpoBruto: comAcento, cabecalho, appSecret: SEGREDO })).toBe(true);
    expect(assinaturaConfere({ corpoBruto: reserializado, cabecalho, appSecret: SEGREDO })).toBe(
      false,
    );
  });

  it('aceita Buffer, que é o que um runtime entrega sem converter', () => {
    expect(
      assinaturaConfere({
        corpoBruto: Buffer.from(CORPO, 'utf8'),
        cabecalho: assinar(CORPO),
        appSecret: SEGREDO,
      }),
    ).toBe(true);
  });
});
