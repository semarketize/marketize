import { describe, expect, it } from 'vitest';
import type { MensagemRecebida } from '@marketize/whatsapp';
import { decidirResposta, parecePedidoDeAcao, type EstadoDeQuemFala } from '../src/conversa';

function texto(corpo: string): MensagemRecebida {
  return {
    id: 'wamid.1',
    telefone: '+5531999998888',
    nome: 'Marcos Souza',
    recebidaEm: new Date(),
    tipo: 'texto',
    texto: corpo,
  };
}

/** Falou, não se cadastrou. É onde a maioria das conversas acontece. */
const CONTATO: EstadoDeQuemFala = { tipo: 'contato', nome: 'Marcos Souza' };

/** Cadastrado, com um negócio. */
const CLIENTE: Extract<EstadoDeQuemFala, { tipo: 'cliente' }> = {
  tipo: 'cliente',
  nome: 'Marcos Souza',
  bloqueado: false,
  contas: ['11111111-1111-4111-8111-111111111111'],
};

describe('primeiro contato', () => {
  it('número desconhecido recebe a apresentação, e ela já promete o preço', () => {
    const resposta = decidirResposta({
      estado: { tipo: 'desconhecido' },
      mensagem: texto('oi'),
    });

    expect(resposta.tipo).toBe('texto');
    // A promessa do MND: conversar é grátis, paga quem investe. Ela precisa
    // estar na primeira mensagem, que é a única que todo mundo lê.
    expect(resposta).toMatchObject({ texto: expect.stringContaining('de graça') });
  });

  it('não pede cadastro no primeiro "oi" — a conversa é livre (RF-59)', () => {
    const resposta = decidirResposta({
      estado: { tipo: 'desconhecido' },
      mensagem: texto('oi'),
    });

    expect(resposta.tipo).not.toBe('convite_de_cadastro');
  });
});

describe('o portão do cadastro (RF-59)', () => {
  it('quem só conversa não recebe formulário', () => {
    const resposta = decidirResposta({
      estado: CONTATO,
      mensagem: texto('como é que funciona isso aí?'),
    });

    expect(resposta.tipo).toBe('texto');
  });

  it('quem pede para agir recebe o convite', () => {
    const resposta = decidirResposta({
      estado: CONTATO,
      mensagem: texto('quero subir uma campanha pro meu pão de queijo'),
    });

    expect(resposta.tipo).toBe('convite_de_cadastro');
  });

  it('quem já se cadastrou não recebe o convite de novo', () => {
    const resposta = decidirResposta({
      estado: CLIENTE,
      mensagem: texto('quero subir uma campanha'),
    });

    expect(resposta.tipo).toBe('texto');
  });
});

describe('conta suspensa', () => {
  it('vem antes de tudo, inclusive do pedido de ação', () => {
    const resposta = decidirResposta({
      estado: { ...CLIENTE, bloqueado: true },
      mensagem: texto('quero subir uma campanha'),
    });

    expect(resposta).toMatchObject({
      tipo: 'texto',
      texto: expect.stringContaining('suspensa'),
    });
  });
});

describe('tipos de mensagem', () => {
  // Este público responde por áudio, e o RF-63 quer áudio. Mas nem o andaime
  // nem o agente com IA entendem áudio ainda — a transcrição depende de
  // fornecedor não escolhido. A resposta pede texto em vez de fingir que ouviu.
  /*
    Desde o ADR-0022 o agente ouve: a voz é transcrita antes e chega aqui como
    texto. Esta frase ficou para o áudio que **não deu** para ouvir — sem
    chave, download recusado, formato que o modelo não lê — e por isso ela não
    diz mais que a gente não ouve áudio, o que seria mentira e ensinaria a
    pessoa a não mandar.
  */
  it('áudio que não deu para ouvir recebe resposta, e convida a escrever', () => {
    const resposta = decidirResposta({
      estado: CONTATO,
      mensagem: {
        id: 'w',
        telefone: '+5531999998888',
        nome: null as unknown as undefined,
        recebidaEm: new Date(),
        tipo: 'audio',
        midiaId: '1',
      },
    });

    expect(resposta).toMatchObject({
      tipo: 'texto',
      texto: expect.stringContaining('ouvir esse áudio'),
    });
  });

  it('o que não sabemos ler pede outro formato, em vez de ignorar', () => {
    const resposta = decidirResposta({
      estado: CONTATO,
      mensagem: {
        id: 'w',
        telefone: '+5531999998888',
        nome: undefined,
        recebidaEm: new Date(),
        tipo: 'outro',
        tipoOriginal: 'location',
      },
    });

    expect(resposta).toMatchObject({ texto: expect.stringContaining('por escrito') });
    expect(resposta).not.toMatchObject({ texto: expect.stringContaining('áudio') });
  });
});

/**
 * A lista de palavras é andaime declarado — o agente a substitui na Fase 3.
 * Os testes existem para que a substituição tenha um alvo: estes casos são o
 * que o agente precisa continuar acertando.
 */
describe('o que conta como pedido de ação (andaime até a Fase 3)', () => {
  it.each([
    'quero anunciar',
    'sobe uma campanha pra mim',
    'posso impulsionar esse post?',
    'quanto custa pra divulgar',
    'quero investir 500 reais',
  ])('reconhece: %s', (frase) => {
    expect(parecePedidoDeAcao(frase)).toBe(true);
  });

  it.each([
    'oi',
    'como funciona?',
    'vocês são de onde?',
    'eu tenho uma padaria em belo horizonte',
    'quanto tempo demora pra responder',
  ])('não confunde com conversa: %s', (frase) => {
    expect(parecePedidoDeAcao(frase)).toBe(false);
  });

  it('não depende de acento nem de caixa', () => {
    expect(parecePedidoDeAcao('QUERO UM ANUNCIO')).toBe(true);
    expect(parecePedidoDeAcao('quero um anúncio')).toBe(true);
  });
});
