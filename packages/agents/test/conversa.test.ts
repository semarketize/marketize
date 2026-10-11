import { describe, expect, it } from 'vitest';
import {
  PROMPT_DA_CONVERSA,
  afirmaExecucao,
  contextoDe,
  responderNaConversa,
  semLinks,
  type QuemFala,
} from '../src/conversa';
import { BRIEFING_VAZIO } from '@marketize/core/briefing';
import { CONSUMO_DE_TESTE, modeloFalso } from '../src/teste';

const SEM_BRIEFING = {
  nome_do_negocio: null,
  segmento: null,
  onde_fica: null,
  raio: null,
  publico: null,
  o_que_mais_vende: null,
  objetivo: null,
  verba_mensal_em_reais: null,
};

function saida(resposta: string, extra: Partial<{ intencao: string; briefing: object }> = {}) {
  return {
    tipo: 'ok' as const,
    saida: { resposta, intencao: 'conversa', briefing: SEM_BRIEFING, ...extra },
    consumo: CONSUMO_DE_TESTE,
  };
}

const CLIENTE: QuemFala = {
  situacao: 'cliente',
  nome: 'Marcos Souza',
  negocios: [
    {
      nome: 'Padaria Souza',
      briefing: { ...BRIEFING_VAZIO, nomeDoNegocio: 'Padaria Souza', segmento: 'padaria' },
      plano: 'nenhum',
    },
  ],
};

describe('o prompt estável não varia por pessoa', () => {
  it('duas pessoas diferentes recebem exatamente o mesmo prefixo cacheado', async () => {
    const modelo = modeloFalso();
    modelo.responder(saida('Oi!'));
    modelo.responder(saida('Oi!'));

    await responderNaConversa(modelo, {
      quem: { situacao: 'desconhecido', nomeDoPerfil: 'Ana' },
      historico: [],
      mensagem: 'oi',
    });
    await responderNaConversa(modelo, { quem: CLIENTE, historico: [], mensagem: 'bom dia' });

    const [primeiro, segundo] = modelo.pedidos;
    expect(primeiro?.sistemaEstavel).toBe(segundo?.sistemaEstavel);
    expect(primeiro?.sistemaEstavel).toBe(PROMPT_DA_CONVERSA);
    // O nome mora na parte variável, depois do cache — nunca no prefixo.
    expect(PROMPT_DA_CONVERSA).not.toContain('Ana');
    expect(PROMPT_DA_CONVERSA).not.toContain('Marcos');
    expect(segundo?.sistemaVariavel).toContain('Marcos');
  });

  it('a tabela da taxa no prompt é a do código', () => {
    expect(PROMPT_DA_CONVERSA).toContain('Abaixo de R$ 2.000 no mês: 30%');
    expect(PROMPT_DA_CONVERSA).toContain('De R$ 2.000 a R$ 9.999 no mês: 20%');
    expect(PROMPT_DA_CONVERSA).toContain('De R$ 10.000 a R$ 99.999 no mês: 15%');
    expect(PROMPT_DA_CONVERSA).toContain('De R$ 100.000 a R$ 999.999 no mês: 10%');
    expect(PROMPT_DA_CONVERSA).toContain('A partir de R$ 1.000.000 no mês: negociado caso a caso');
  });
});

describe('o que vai para o modelo', () => {
  it('o histórico vem antes da mensagem nova, na ordem', async () => {
    const modelo = modeloFalso();
    modelo.responder(saida('Entendi.'));

    await responderNaConversa(modelo, {
      quem: CLIENTE,
      historico: [
        { papel: 'pessoa', texto: 'oi' },
        { papel: 'agente', texto: 'Oi, Marcos!' },
      ],
      mensagem: 'quero anunciar',
    });

    expect(modelo.pedidos[0]?.falas).toEqual([
      { papel: 'pessoa', texto: 'oi' },
      { papel: 'agente', texto: 'Oi, Marcos!' },
      { papel: 'pessoa', texto: 'quero anunciar' },
    ]);
    expect(modelo.pedidos[0]?.esforco).toBe('low');
  });

  it('o cliente com um negócio leva o briefing e o que falta', () => {
    const contexto = contextoDe(CLIENTE);
    expect(contexto).toContain('Negócio: Padaria Souza');
    expect(contexto).toContain('- o que o negócio faz: padaria');
    expect(contexto).toContain('Falta no briefing:');
    expect(contexto).toContain('quanto pode investir por mês em anúncio');
  });

  it('o cliente com dois negócios não leva briefing nenhum', () => {
    const contexto = contextoDe({
      situacao: 'cliente',
      nome: 'Marcos',
      negocios: [
        { nome: 'Padaria Souza', briefing: BRIEFING_VAZIO, plano: 'nenhum' },
        { nome: 'Souza Bolos', briefing: BRIEFING_VAZIO, plano: 'nenhum' },
      ],
    });
    expect(contexto).toContain('Padaria Souza, Souza Bolos');
    expect(contexto).toContain('pelo portal');
    expect(contexto).not.toContain('Falta no briefing');
  });
});

describe('o que volta do modelo', () => {
  it('traduz o briefing para o tipo do código e arredonda a verba', async () => {
    const modelo = modeloFalso();
    modelo.responder(
      saida('Anotado!', {
        briefing: { ...SEM_BRIEFING, onde_fica: 'Savassi, BH', verba_mensal_em_reais: 1499.6 },
      }),
    );

    const resposta = await responderNaConversa(modelo, {
      quem: CLIENTE,
      historico: [],
      mensagem: 'fico na Savassi, posso uns 1500',
    });

    expect(resposta.tipo).toBe('ok');
    if (resposta.tipo !== 'ok') return;
    expect(resposta.briefing.ondeFica).toBe('Savassi, BH');
    expect(resposta.briefing.verbaMensal).toBe(1500);
    expect(resposta.briefing.segmento).toBeNull();
  });

  it('remove link que o modelo inventou', async () => {
    const modelo = modeloFalso();
    modelo.responder(saida('Faça o cadastro em https://app.semarketize.com/cadastro agora.'));

    const resposta = await responderNaConversa(modelo, {
      quem: { situacao: 'contato', nomeDoPerfil: null },
      historico: [],
      mensagem: 'quero anunciar',
    });

    expect(resposta.tipo === 'ok' && resposta.texto).toBe('Faça o cadastro em agora.');
  });

  it('resposta que só tinha link vira falha, e não mensagem vazia', async () => {
    const modelo = modeloFalso();
    modelo.responder(saida('www.semarketize.com'));

    const resposta = await responderNaConversa(modelo, {
      quem: { situacao: 'contato', nomeDoPerfil: null },
      historico: [],
      mensagem: 'link?',
    });

    expect(resposta).toMatchObject({ tipo: 'falhou', motivo: 'fora_do_formato' });
  });

  it('a falha do modelo passa adiante, para quem chama decidir', async () => {
    const modelo = modeloFalso();
    modelo.responder({ tipo: 'falhou', motivo: 'recusa', consumo: CONSUMO_DE_TESTE });

    const resposta = await responderNaConversa(modelo, {
      quem: CLIENTE,
      historico: [],
      mensagem: 'oi',
    });

    expect(resposta).toMatchObject({ tipo: 'falhou', motivo: 'recusa' });
  });
});

describe('guardrails', () => {
  it.each([
    ['Pronto, subi sua campanha!', true],
    ['Já está no ar desde ontem.', true],
    ['Ativei o anúncio da manhã.', true],
    ['Vou te mandar o link do cadastro na próxima mensagem.', false],
    ['Quando o PIX for pago, a campanha sobe.', false],
  ])('afirmaExecucao(%j) é %s', (texto, esperado) => {
    expect(afirmaExecucao(texto)).toBe(esperado);
  });

  it.each([
    ['veja em http://exemplo.com.', 'veja em.'],
    ['entra no semarketize.com/entrar e pronto', 'entra no e pronto'],
    ['sem link nenhum', 'sem link nenhum'],
  ])('semLinks(%j)', (texto, esperado) => {
    expect(semLinks(texto)).toBe(esperado);
  });
});
