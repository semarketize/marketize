import { describe, expect, it, vi } from 'vitest';
import { enviarTexto, FalhaDeEnvio } from '../src/envio';

const CONFIGURACAO = {
  phoneNumberId: '106540352242922',
  token: 'EAAG-token-secreto',
  versao: 'v23.0',
};

function respostaDe(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status });
}

describe('envio de texto', () => {
  it('chama a Graph API no endereço certo e devolve o id da mensagem', async () => {
    const buscar = vi.fn().mockResolvedValue(respostaDe({ messages: [{ id: 'wamid.ENVIADA' }] }));

    const id = await enviarTexto(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      { para: '+5531999998888', texto: 'Oi, Marcos!' },
    );

    expect(id).toBe('wamid.ENVIADA');

    const [url, opcoes] = buscar.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/106540352242922/messages');
    expect((opcoes.headers as Record<string, string>)['Authorization']).toBe(
      'Bearer EAAG-token-secreto',
    );
    expect(JSON.parse(opcoes.body as string)).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '+5531999998888',
      type: 'text',
      text: { body: 'Oi, Marcos!', preview_url: false },
    });
  });

  it('não gera prévia de link: ela empurra o próprio link para fora da tela', async () => {
    const buscar = vi.fn().mockResolvedValue(respostaDe({ messages: [{ id: 'w' }] }));

    await enviarTexto(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      { para: '+5531999998888', texto: 'https://app.semarketize.com/cadastro/abc' },
    );

    const [, opcoes] = buscar.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(opcoes.body as string).text.preview_url).toBe(false);
  });

  it('erro da Meta vira exceção que carrega o corpo — ele é específico e acionável', async () => {
    const buscar = vi
      .fn()
      .mockResolvedValue(
        respostaDe({ error: { message: 'Recipient phone number not in allowed list' } }, 400),
      );

    const falha = await enviarTexto(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      { para: '+5531999998888', texto: 'oi' },
    ).catch((erro: unknown) => erro);

    expect(falha).toBeInstanceOf(FalhaDeEnvio);
    expect((falha as FalhaDeEnvio).status).toBe(400);
    expect((falha as FalhaDeEnvio).message).toContain('not in allowed list');
  });

  it('resposta 200 sem id também é falha — sucesso sem id não é sucesso', async () => {
    const buscar = vi.fn().mockResolvedValue(respostaDe({ messages: [] }));

    await expect(
      enviarTexto(
        { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
        { para: '+5531999998888', texto: 'oi' },
      ),
    ).rejects.toBeInstanceOf(FalhaDeEnvio);
  });
});
