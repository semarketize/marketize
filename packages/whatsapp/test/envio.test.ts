import { describe, expect, it, vi } from 'vitest';
import {
  enviarCodigoDeVerificacao,
  enviarImagem,
  enviarTexto,
  FalhaDeEnvio,
  marcarComoLida,
} from '../src/envio';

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

describe('envio do código de verificação', () => {
  it('manda o modelo aprovado com o código no corpo e no botão de copiar', async () => {
    const buscar = vi.fn().mockResolvedValue(respostaDe({ messages: [{ id: 'wamid.CODIGO' }] }));

    const enviado = await enviarCodigoDeVerificacao(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      { para: '+5531999998888', codigo: '042317' },
    );

    // Sem `contacts` na resposta, o número é o que foi pedido.
    expect(enviado).toEqual({ mensagemId: 'wamid.CODIGO', telefone: '+5531999998888' });
    const [url, opcoes] = buscar.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/106540352242922/messages');
    expect(JSON.parse(opcoes.body as string)).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '+5531999998888',
      type: 'template',
      template: {
        name: 'codigo_de_verificacao',
        language: { code: 'pt_BR' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: '042317' }] },
          {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: '042317' }],
          },
        ],
      },
    });
  });

  it('recusa o que não é código de seis números antes de chamar a Meta', async () => {
    const buscar = vi.fn();

    await expect(
      enviarCodigoDeVerificacao(
        { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
        { para: '+5531999998888', codigo: '12345' },
      ),
    ).rejects.toThrow();
    expect(buscar).not.toHaveBeenCalled();
  });

  it('erro da Meta no modelo também vira FalhaDeEnvio com o corpo', async () => {
    const buscar = vi
      .fn()
      .mockResolvedValue(respostaDe({ error: { message: 'Template name does not exist' } }, 404));

    await expect(
      enviarCodigoDeVerificacao(
        { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
        { para: '+5531999998888', codigo: '123456' },
      ),
    ).rejects.toThrow(/Template name does not exist/);
  });
});

describe('o número que a Meta reconhece', () => {
  it('o envio do código devolve o wa_id canônico, que pode vir sem o 9', async () => {
    const buscar = vi.fn().mockResolvedValue(
      respostaDe({
        contacts: [{ input: '+5531999998888', wa_id: '553199998888' }],
        messages: [{ id: 'wamid.X' }],
      }),
    );

    const enviado = await enviarCodigoDeVerificacao(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      { para: '+5531999998888', codigo: '123456' },
    );
    expect(enviado).toEqual({ mensagemId: 'wamid.X', telefone: '+553199998888' });
  });
});

describe('envio de imagem', () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

  it('sobe a imagem para a Meta e manda a mensagem com o id dela, nunca um link', async () => {
    const buscar = vi
      .fn()
      .mockResolvedValueOnce(respostaDe({ id: 'media_1' }))
      .mockResolvedValueOnce(respostaDe({ messages: [{ id: 'wamid.QR' }] }));

    const id = await enviarImagem(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      { para: '+5531999998888', imagem: PNG, tipo: 'image/png', legenda: 'QR do PIX' },
    );

    expect(id).toBe('wamid.QR');

    const [urlDaSubida, subida] = buscar.mock.calls[0] as [string, RequestInit];
    expect(urlDaSubida).toBe('https://graph.facebook.com/v23.0/106540352242922/media');
    const formulario = subida.body as FormData;
    expect(formulario.get('messaging_product')).toBe('whatsapp');
    expect(formulario.get('type')).toBe('image/png');
    expect((formulario.get('file') as Blob).size).toBe(4);
    // O `fetch` escreve o multipart com a fronteira; escrito à mão, a Meta recusa.
    expect((subida.headers as Record<string, string>)['Content-Type']).toBeUndefined();

    const [, envio] = buscar.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(envio.body as string)).toMatchObject({
      to: '+5531999998888',
      type: 'image',
      image: { id: 'media_1', caption: 'QR do PIX' },
    });
  });

  it('a subida recusada é falha, e a mensagem não sai', async () => {
    const buscar = vi.fn().mockResolvedValueOnce(respostaDe({ error: { message: 'x' } }, 400));

    await expect(
      enviarImagem(
        { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
        { para: '+5531999998888', imagem: PNG, tipo: 'image/png' },
      ),
    ).rejects.toBeInstanceOf(FalhaDeEnvio);
    expect(buscar).toHaveBeenCalledTimes(1);
  });
});

describe('recibo de leitura', () => {
  it('marca como lida e pede o "digitando…" no mesmo pedido', async () => {
    const buscar = vi.fn().mockResolvedValue(respostaDe({ success: true }));

    await marcarComoLida(
      { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
      { mensagemId: 'wamid.RECEBIDA' },
    );

    const [url, opcoes] = buscar.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/106540352242922/messages');
    // Os dois juntos porque a Meta não mostra o indicador sem o recibo.
    expect(JSON.parse(opcoes.body as string)).toEqual({
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: 'wamid.RECEBIDA',
      typing_indicator: { type: 'text' },
    });
  });

  it('a resposta não traz id de mensagem, e isso não é falha', async () => {
    // `{"success": true}` passaria batido por `postar`, que exige `messages[0].id`.
    const buscar = vi.fn().mockResolvedValue(respostaDe({ success: true }));

    await expect(
      marcarComoLida(
        { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
        { mensagemId: 'wamid.X' },
      ),
    ).resolves.toBeUndefined();
  });

  it('recusa da Meta vira FalhaDeEnvio, para quem chama decidir', async () => {
    const buscar = vi
      .fn()
      .mockResolvedValue(respostaDe({ error: { message: 'id inválido' } }, 400));

    await expect(
      marcarComoLida(
        { ...CONFIGURACAO, buscar: buscar as unknown as typeof fetch },
        { mensagemId: 'wamid.VELHA' },
      ),
    ).rejects.toBeInstanceOf(FalhaDeEnvio);
  });
});
