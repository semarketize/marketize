import { describe, expect, it, vi } from 'vitest';
import { bloquearNoWhatsApp, desbloquearNoWhatsApp } from '../src/bloqueio';
import { FalhaDeEnvio } from '../src/envio';

const CONFIGURACAO = {
  phoneNumberId: '106540352242922',
  token: 'EAAG-token-secreto',
  versao: 'v23.0',
};

function respostaDe(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status });
}

describe('bloqueio na Meta', () => {
  it('chama a Block Users API no endereço certo, um número por item', async () => {
    const buscar = vi.fn().mockResolvedValue(
      respostaDe({
        messaging_product: 'whatsapp',
        block_users: { added_users: [{ input: '+557140205353', wa_id: '557140205353' }] },
      }),
    );

    const resultado = await bloquearNoWhatsApp(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      '+557140205353',
    );

    expect(resultado).toEqual({ tipo: 'aceito' });
    const [url, opcoes] = buscar.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/106540352242922/block_users');
    expect(opcoes.method).toBe('POST');
    expect(JSON.parse(opcoes.body as string)).toEqual({
      messaging_product: 'whatsapp',
      block_users: [{ user: '+557140205353' }],
    });
  });

  /**
   * A resposta real de 03/11/2026, tentando bloquear o robô do gov.br nove dias
   * depois da última mensagem dele: erro por número **e** erro geral, no mesmo
   * corpo. A recusa é um desfecho, não uma falha — o worker tenta de novo na
   * próxima vez que o número escrever.
   */
  it('a recusa por número volta com o código e o motivo da Meta', async () => {
    const buscar = vi.fn().mockResolvedValue(
      respostaDe(
        {
          messaging_product: 'whatsapp',
          block_users: {
            added_users: [],
            failed_users: [
              {
                input: '+557140205353',
                errors: [
                  {
                    message: 'Re-engagement check failed',
                    code: 131047,
                    error_data: { details: 'Failed to block due to re-engagement check failed' },
                  },
                ],
              },
            ],
          },
          error: { message: '(#139100) Failed to block/unblock users', code: 139100 },
        },
        400,
      ),
    );

    const resultado = await bloquearNoWhatsApp(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      '+557140205353',
    );

    expect(resultado).toEqual({
      tipo: 'recusado',
      codigo: 131047,
      motivo:
        '131047 Re-engagement check failed — Failed to block due to re-engagement check failed',
    });
  });

  it('desbloquear é DELETE no mesmo endereço, e a Meta responde em removed_users', async () => {
    const buscar = vi.fn().mockResolvedValue(
      respostaDe({
        block_users: { removed_users: [{ input: '+557140205353', wa_id: '557140205353' }] },
      }),
    );

    const resultado = await desbloquearNoWhatsApp(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      '+557140205353',
    );

    expect(resultado).toEqual({ tipo: 'aceito' });
    const [url, opcoes] = buscar.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/106540352242922/block_users');
    expect(opcoes.method).toBe('DELETE');
  });

  it('erro sem a lista por número é falha de verdade, com o corpo junto', async () => {
    const buscar = vi
      .fn()
      .mockResolvedValue(
        respostaDe({ error: { message: 'Invalid OAuth access token', code: 190 } }, 401),
      );

    await expect(
      bloquearNoWhatsApp(
        { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
        '+5511999910621',
      ),
    ).rejects.toBeInstanceOf(FalhaDeEnvio);
  });
});
