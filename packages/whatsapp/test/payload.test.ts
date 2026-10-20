import { describe, expect, it } from 'vitest';
import { avisosDe, mensagensDe } from '../src/payload';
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

describe('os avisos de entrega', () => {
  const envelope = (statuses: unknown[]) => ({
    object: 'whatsapp_business_account',
    entry: [{ id: '1', changes: [{ field: 'messages', value: { statuses } }] }],
  });

  it('lê as quatro etapas e traduz o número para E.164', () => {
    const avisos = avisosDe(
      envelope([
        { id: 'wamid.1', status: 'sent', timestamp: '1700000000', recipient_id: '5575999998888' },
        {
          id: 'wamid.2',
          status: 'delivered',
          timestamp: '1700000001',
          recipient_id: '5575999998888',
        },
        { id: 'wamid.3', status: 'read', timestamp: '1700000002', recipient_id: '5575999998888' },
      ]),
    );
    expect(avisos.map((a) => a.estado)).toEqual(['enviada', 'entregue', 'lida']);
    expect(avisos[0]?.telefone).toBe('+5575999998888');
    expect(avisos[0]?.quando.toISOString()).toBe('2023-11-14T22:13:20.000Z');
  });

  /*
    O caso que abriu esta porta: o link para conectar a conta da Meta não
    chegou no telefone da primeira cliente de fora, e do nosso lado o registro
    dizia "enviado" porque a Meta tinha devolvido 200 e um id.
  */
  it('a falha traz o código, o título e o detalhe — é o que diz o motivo', () => {
    const [aviso] = avisosDe(
      envelope([
        {
          id: 'wamid.4',
          status: 'failed',
          timestamp: '1700000003',
          recipient_id: '5575999998888',
          errors: [
            {
              code: 131036,
              title: "Message failed to be delivered on at least one of the user's device",
              error_data: { details: 'Message payload not found' },
            },
          ],
        },
      ]),
    );
    expect(aviso?.estado).toBe('falhou');
    expect(aviso?.erro?.codigo).toBe(131036);
    expect(aviso?.erro?.detalhe).toBe('Message payload not found');
  });

  it('falha sem texto nenhum ainda diz algo, em vez de um aviso vazio', () => {
    const [aviso] = avisosDe(
      envelope([{ id: 'w', status: 'failed', timestamp: '1', recipient_id: '5575999998888' }]),
    );
    expect(aviso?.erro?.titulo).toBe('a Meta não disse o motivo');
  });

  it('estado que a gente não conhece é ignorado, não derruba o resto', () => {
    const avisos = avisosDe(
      envelope([
        { id: 'w1', status: 'inventado_pela_meta', timestamp: '1', recipient_id: '5575999998888' },
        { id: 'w2', status: 'read', timestamp: '2', recipient_id: '5575999998888' },
      ]),
    );
    expect(avisos.map((a) => a.mensagemId)).toEqual(['w2']);
  });

  it('corpo sem avisos, e corpo que não é objeto, devolvem lista vazia', () => {
    expect(avisosDe({ entry: [{ changes: [{ value: { messages: [] } }] }] })).toEqual([]);
    expect(avisosDe('não é objeto')).toEqual([]);
    expect(avisosDe(undefined)).toEqual([]);
  });

  it('mensagens e avisos convivem no mesmo corpo', () => {
    const corpo = {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: 'm1',
                    from: '5575999998888',
                    type: 'text',
                    text: { body: 'oi' },
                    timestamp: '1',
                  },
                ],
                statuses: [
                  { id: 'w1', status: 'read', timestamp: '2', recipient_id: '5575999998888' },
                ],
              },
            },
          ],
        },
      ],
    };
    expect(mensagensDe(corpo)).toHaveLength(1);
    expect(avisosDe(corpo)).toHaveLength(1);
  });
});
