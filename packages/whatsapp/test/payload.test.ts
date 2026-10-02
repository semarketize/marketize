import { describe, expect, it } from 'vitest';
import { mensagensDe } from '../src/payload';
import { paraE164 } from '../src/telefone';

/** O formato que a Cloud API entrega, reduzido ao que o parser lê. */
function entrega(mensagens: unknown[], contatos: unknown[] = []): unknown {
  return {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: '102290129340398',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '15550783881', phone_number_id: '106540352242922' },
              contacts: contatos,
              messages: mensagens,
            },
          },
        ],
      },
    ],
  };
}

const CONTATO = { profile: { name: 'Marcos Souza' }, wa_id: '5531999998888' };

describe('mensagens recebidas', () => {
  it('lê uma mensagem de texto, com o nome que vem de graça em contacts', () => {
    const [mensagem] = mensagensDe(
      entrega(
        [
          {
            from: '5531999998888',
            id: 'wamid.ABC',
            timestamp: '1759400000',
            type: 'text',
            text: { body: 'quero anunciar o meu pão' },
          },
        ],
        [CONTATO],
      ),
    );

    expect(mensagem).toEqual({
      id: 'wamid.ABC',
      telefone: '+5531999998888',
      nome: 'Marcos Souza',
      recebidaEm: new Date(1_759_400_000_000),
      tipo: 'texto',
      texto: 'quero anunciar o meu pão',
    });
  });

  it('lê áudio — é como esse público responde pergunta aberta', () => {
    const [mensagem] = mensagensDe(
      entrega([
        {
          from: '5531999998888',
          id: 'wamid.AUDIO',
          timestamp: '1759400001',
          type: 'audio',
          audio: { id: '1234', mime_type: 'audio/ogg; codecs=opus' },
        },
      ]),
    );

    expect(mensagem).toMatchObject({ tipo: 'audio', midiaId: '1234', nome: undefined });
  });

  it('lê imagem com legenda — vira criativo da galeria (RF-55)', () => {
    const [mensagem] = mensagensDe(
      entrega([
        {
          from: '5531999998888',
          id: 'wamid.IMG',
          timestamp: '1759400002',
          type: 'image',
          image: { id: '9876', mime_type: 'image/jpeg', caption: 'a vitrine de hoje' },
        },
      ]),
    );

    expect(mensagem).toMatchObject({
      tipo: 'imagem',
      midiaId: '9876',
      legenda: 'a vitrine de hoje',
    });
  });

  it('tipo que não tratamos vira `outro`, nomeando o original', () => {
    const [mensagem] = mensagensDe(
      entrega([
        { from: '5531999998888', id: 'wamid.LOC', timestamp: '1759400003', type: 'location' },
      ]),
    );

    expect(mensagem).toMatchObject({ tipo: 'outro', tipoOriginal: 'location' });
  });

  it('ignora entrega de status, que não traz mensagem nenhuma', () => {
    const statusDeEntrega = {
      object: 'whatsapp_business_account',
      entry: [
        {
          id: '1',
          changes: [
            {
              field: 'messages',
              value: { messaging_product: 'whatsapp', statuses: [{ status: 'delivered' }] },
            },
          ],
        },
      ],
    };

    expect(mensagensDe(statusDeEntrega)).toEqual([]);
  });

  it.each([
    ['nulo', null],
    ['string', 'nada disso'],
    ['objeto vazio', {}],
    ['entry que não é lista', { entry: 'errado' }],
    ['mensagem sem id', entrega([{ from: '5531999998888', timestamp: '1', type: 'text' }])],
    ['mensagem sem from', entrega([{ id: 'wamid.X', timestamp: '1', type: 'text' }])],
    ['from que não é número', entrega([{ from: 'abc', id: 'w', timestamp: '1', type: 'text' }])],
  ])(
    'não estoura com payload %s — reentrega do que sempre falha vira fila infinita',
    (_, bruto) => {
      expect(() => mensagensDe(bruto)).not.toThrow();
      expect(mensagensDe(bruto)).toEqual([]);
    },
  );

  it('lê várias mensagens da mesma entrega', () => {
    const lidas = mensagensDe(
      entrega(
        [
          { from: '5531999998888', id: 'w1', timestamp: '1', type: 'text', text: { body: 'oi' } },
          { from: '5531900000000', id: 'w2', timestamp: '2', type: 'text', text: { body: 'olá' } },
        ],
        [CONTATO],
      ),
    );

    expect(lidas.map((m) => m.id)).toEqual(['w1', 'w2']);
    // O nome só acompanha quem está em `contacts`.
    expect(lidas[1]?.nome).toBeUndefined();
  });
});

describe('número em E.164', () => {
  it('põe o + que a Meta não manda', () => {
    expect(paraE164('5531999998888')).toBe('+5531999998888');
  });

  it('aceita o que já vem formatado', () => {
    expect(paraE164('+55 (31) 99999-8888')).toBe('+5531999998888');
  });

  it.each([
    ['vazio', ''],
    ['só símbolos', '---'],
    ['começando com zero', '0531999998888'],
  ])('recusa %s', (_, bruto) => {
    expect(() => paraE164(bruto)).toThrow();
  });
});
