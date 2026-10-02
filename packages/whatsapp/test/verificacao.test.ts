import { describe, expect, it } from 'vitest';
import { responderVerificacao } from '../src/verificacao';

const TOKEN = 'token-combinado-no-painel';

function parametros(entradas: Record<string, string>): URLSearchParams {
  return new URLSearchParams(entradas);
}

describe('verificação do webhook', () => {
  it('devolve o desafio quando modo e token conferem', () => {
    const desafio = responderVerificacao({
      parametros: parametros({
        'hub.mode': 'subscribe',
        'hub.verify_token': TOKEN,
        'hub.challenge': '1158201444',
      }),
      verifyToken: TOKEN,
    });

    expect(desafio).toBe('1158201444');
  });

  it('não devolve nada com token errado — senão qualquer um aponta um webhook para cá', () => {
    expect(
      responderVerificacao({
        parametros: parametros({
          'hub.mode': 'subscribe',
          'hub.verify_token': 'chutado',
          'hub.challenge': '1158201444',
        }),
        verifyToken: TOKEN,
      }),
    ).toBeUndefined();
  });

  it.each([
    [
      'modo diferente de subscribe',
      { 'hub.mode': 'unsubscribe', 'hub.verify_token': TOKEN, 'hub.challenge': '1' },
    ],
    ['sem modo', { 'hub.verify_token': TOKEN, 'hub.challenge': '1' }],
    ['sem token', { 'hub.mode': 'subscribe', 'hub.challenge': '1' }],
    ['sem desafio', { 'hub.mode': 'subscribe', 'hub.verify_token': TOKEN }],
    ['desafio vazio', { 'hub.mode': 'subscribe', 'hub.verify_token': TOKEN, 'hub.challenge': '' }],
  ])('recusa chamada %s', (_, entradas) => {
    expect(
      responderVerificacao({ parametros: parametros(entradas), verifyToken: TOKEN }),
    ).toBeUndefined();
  });
});
