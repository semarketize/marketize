import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { mensagensDa, modeloAnthropic } from '../src/anthropic';

/**
 * O adaptador contra um cliente de mentira — o que se prova aqui é o
 * tratamento do que a API devolve, não a API.
 */
function clienteQueDevolve(mensagem: unknown, recebidos: unknown[] = []): Anthropic {
  return {
    beta: {
      messages: {
        stream(parametros: unknown) {
          recebidos.push(parametros);
          return { finalMessage: () => Promise.resolve(mensagem) };
        },
      },
    },
  } as unknown as Anthropic;
}

function clienteQueFalha(erro: Error): Anthropic {
  return {
    beta: {
      messages: {
        stream() {
          return { finalMessage: () => Promise.reject(erro) };
        },
      },
    },
  } as unknown as Anthropic;
}

const USO = {
  input_tokens: 100,
  output_tokens: 50,
  cache_read_input_tokens: 3000,
  cache_creation_input_tokens: 0,
};

const PEDIDO = {
  agente: 'conversa' as const,
  esforco: 'low' as const,
  maxTokens: 1000,
  sistemaEstavel: 'regras',
  sistemaVariavel: 'quem fala',
  falas: [{ papel: 'pessoa' as const, texto: 'oi' }],
  saida: z.object({ resposta: z.string() }),
};

describe('o adaptador da Anthropic', () => {
  it('monta o pedido com cache no fim do prompt estável e o modelo de reserva', async () => {
    const recebidos: unknown[] = [];
    const modelo = modeloAnthropic(
      clienteQueDevolve(
        {
          model: 'claude-opus-5-5',
          stop_reason: 'end_turn',
          usage: USO,
          parsed_output: { resposta: 'Oi!' },
        },
        recebidos,
      ),
    );

    const resultado = await modelo.gerar(PEDIDO);

    expect(resultado).toMatchObject({ tipo: 'ok', saida: { resposta: 'Oi!' } });
    const enviado = recebidos[0] as Record<string, unknown>;
    expect(enviado['model']).toBe('claude-opus-5-5');
    expect(enviado['fallbacks']).toBe('default');
    expect(enviado['betas']).toEqual(['server-side-fallback-2026-07-01']);
    expect(enviado['system']).toEqual([
      { type: 'text', text: 'regras', cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'quem fala' },
    ]);
  });

  it('recusa chega como 200 e vira falha, sem ler o conteúdo', async () => {
    const modelo = modeloAnthropic(
      clienteQueDevolve({ model: 'm', stop_reason: 'refusal', usage: USO, parsed_output: null }),
    );
    expect(await modelo.gerar(PEDIDO)).toMatchObject({ tipo: 'falhou', motivo: 'recusa' });
  });

  it('saída cortada no teto vira falha', async () => {
    const modelo = modeloAnthropic(
      clienteQueDevolve({ model: 'm', stop_reason: 'max_tokens', usage: USO, parsed_output: null }),
    );
    expect(await modelo.gerar(PEDIDO)).toMatchObject({ tipo: 'falhou', motivo: 'cortada' });
  });

  it('saída fora do schema vira falha', async () => {
    const modelo = modeloAnthropic(
      clienteQueDevolve({
        model: 'm',
        stop_reason: 'end_turn',
        usage: USO,
        parsed_output: { outra: 1 },
      }),
    );
    expect(await modelo.gerar(PEDIDO)).toMatchObject({ tipo: 'falhou', motivo: 'fora_do_formato' });
  });

  it('erro de rede vira falha, e não exceção', async () => {
    const modelo = modeloAnthropic(clienteQueFalha(new Error('529 overloaded')));
    expect(await modelo.gerar(PEDIDO)).toMatchObject({
      tipo: 'falhou',
      motivo: 'erro',
      detalhe: '529 overloaded',
    });
  });

  it('registra o consumo, inclusive o cache lido', async () => {
    let relogio = 1000;
    const modelo = modeloAnthropic(
      clienteQueDevolve({
        model: 'claude-opus-5-5',
        stop_reason: 'end_turn',
        usage: USO,
        parsed_output: { resposta: 'ok' },
      }),
      () => (relogio += 250),
    );

    const resultado = await modelo.gerar(PEDIDO);

    expect(resultado.tipo === 'ok' && resultado.consumo).toEqual({
      modelo: 'claude-opus-5-5',
      tokensDeEntrada: 100,
      tokensDeCacheLidos: 3000,
      tokensDeCacheEscritos: 0,
      tokensDeSaida: 50,
      milissegundos: 250,
    });
  });
});

describe('mensagensDa', () => {
  it('a conversa nunca começa pelo agente', () => {
    expect(
      mensagensDa([
        { papel: 'agente', texto: 'resposta cortada pelo limite do histórico' },
        { papel: 'pessoa', texto: 'oi' },
        { papel: 'agente', texto: 'Oi!' },
      ]),
    ).toEqual([
      { role: 'user', content: 'oi' },
      { role: 'assistant', content: 'Oi!' },
    ]);
  });

  it('sem fala da pessoa, não há o que mandar', () => {
    expect(mensagensDa([{ papel: 'agente', texto: 'oi' }])).toEqual([]);
  });
});
