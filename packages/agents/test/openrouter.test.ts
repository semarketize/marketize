import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { corpoDoPedido, modeloOpenRouter, schemaEstrito } from '../src/openrouter';
import { modelosDaTarefa } from '../src/modelo';

const SAIDA = z.object({ resposta: z.string(), nota: z.number().nullable() });

const PEDIDO = {
  agente: 'conversa' as const,
  esforco: 'low' as const,
  maxTokens: 1000,
  sistemaEstavel: 'regras',
  sistemaVariavel: 'quem fala',
  falas: [
    { papel: 'agente' as const, texto: 'cortada pelo limite do histórico' },
    { papel: 'pessoa' as const, texto: 'oi' },
  ],
  saida: SAIDA,
};

function respostaDoOpenRouter(conteudo: unknown, extra: Record<string, unknown> = {}) {
  return {
    model: 'anthropic/claude-haiku-5.5',
    choices: [
      {
        finish_reason: 'stop',
        message: { content: typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo) },
      },
    ],
    usage: {
      prompt_tokens: 4200,
      completion_tokens: 80,
      cost: 0.00031,
      prompt_tokens_details: { cached_tokens: 3000, cache_write_tokens: 0 },
    },
    ...extra,
  };
}

function buscarQueDevolve(status: number, corpo: unknown, enviados: unknown[] = []): typeof fetch {
  return (async (_url: string, opcoes: RequestInit) => {
    enviados.push(JSON.parse(opcoes.body as string));
    return new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status });
  }) as unknown as typeof fetch;
}

describe('o pedido ao OpenRouter', () => {
  it('leva as três condições do ADR-0019 em toda chamada', () => {
    const corpo = corpoDoPedido(PEDIDO, ['anthropic/claude-haiku-5.5', 'openai/gpt-6-luna']);

    expect(corpo.provider).toEqual({ require_parameters: true, data_collection: 'deny' });
    expect(corpo.models).toEqual(['anthropic/claude-haiku-5.5', 'openai/gpt-6-luna']);
    expect(corpo.response_format.type).toBe('json_schema');
    expect(corpo.reasoning).toEqual({ effort: 'low' });
  });

  it('marca o cache no fim do prompt estável, só em modelo da Anthropic', () => {
    const anthropic = corpoDoPedido(PEDIDO, ['anthropic/claude-haiku-5.5']);
    expect(anthropic.messages[0]).toEqual({
      role: 'system',
      content: [
        { type: 'text', text: 'regras', cache_control: { type: 'ephemeral' } },
        { type: 'text', text: 'quem fala' },
      ],
    });

    const outro = corpoDoPedido(PEDIDO, ['openai/gpt-6-luna']);
    expect(JSON.stringify(outro.messages[0])).not.toContain('cache_control');
  });

  it('a conversa nunca começa pelo agente', () => {
    const corpo = corpoDoPedido(PEDIDO, ['anthropic/claude-haiku-5.5']);
    expect(corpo.messages.slice(1)).toEqual([{ role: 'user', content: 'oi' }]);
  });

  it('o schema sai estrito: chaves extras fechadas e todas exigidas, nulo permitido', () => {
    const schema = schemaEstrito(SAIDA);
    expect(schema['additionalProperties']).toBe(false);
    expect(schema['required']).toEqual(['resposta', 'nota']);
    expect(JSON.stringify(schema)).toContain('"null"');
  });
});

describe('a resposta do OpenRouter', () => {
  it('confere com o schema e separa o cache da entrada nova', async () => {
    const modelo = modeloOpenRouter({
      chave: 'sk-or-teste',
      buscar: buscarQueDevolve(200, respostaDoOpenRouter({ resposta: 'Oi!', nota: null })),
      agora: (() => {
        let t = 0;
        return () => (t += 100);
      })(),
    });

    const resultado = await modelo.gerar(PEDIDO);

    expect(resultado).toEqual({
      tipo: 'ok',
      saida: { resposta: 'Oi!', nota: null },
      consumo: {
        modelo: 'anthropic/claude-haiku-5.5',
        tokensDeEntrada: 1200,
        tokensDeCacheLidos: 3000,
        tokensDeCacheEscritos: 0,
        tokensDeSaida: 80,
        milissegundos: 100,
        custoEmDolar: 0.00031,
      },
    });
  });

  it.each([
    ['length', 'cortada'],
    ['content_filter', 'recusa'],
  ])('finish_reason %s vira falha "%s"', async (parada, motivo) => {
    const corpo = respostaDoOpenRouter({ resposta: 'x', nota: 1 });
    corpo.choices[0]!.finish_reason = parada;
    const modelo = modeloOpenRouter({ chave: 'k', buscar: buscarQueDevolve(200, corpo) });

    expect(await modelo.gerar(PEDIDO)).toMatchObject({ tipo: 'falhou', motivo });
  });

  it('JSON fora do schema vira falha, e não exceção', async () => {
    const modelo = modeloOpenRouter({
      chave: 'k',
      buscar: buscarQueDevolve(200, respostaDoOpenRouter({ outra: 1 })),
    });
    expect(await modelo.gerar(PEDIDO)).toMatchObject({ tipo: 'falhou', motivo: 'fora_do_formato' });
  });

  it('crédito acabado (402) vira falha com o motivo no detalhe', async () => {
    const modelo = modeloOpenRouter({
      chave: 'k',
      buscar: buscarQueDevolve(402, { error: { message: 'Insufficient credits' } }),
    });
    const resultado = await modelo.gerar(PEDIDO);
    expect(resultado).toMatchObject({ tipo: 'falhou', motivo: 'erro' });
    expect(resultado.tipo === 'falhou' && resultado.detalhe).toContain('Insufficient credits');
  });

  it('erro de rede vira falha', async () => {
    const modelo = modeloOpenRouter({
      chave: 'k',
      buscar: (() => Promise.reject(new Error('ECONNRESET'))) as unknown as typeof fetch,
    });
    expect(await modelo.gerar(PEDIDO)).toMatchObject({ tipo: 'falhou', motivo: 'erro' });
  });
});

describe('o modelo de cada tarefa', () => {
  it('padrão: modelo barato na conversa, grande no plano, cada um com reserva', () => {
    expect(modelosDaTarefa('conversa', {})).toEqual([
      'openai/gpt-6-luna',
      'google/gemini-2.5-flash-lite',
    ]);
    expect(modelosDaTarefa('estrategista', {})[0]).toBe('anthropic/claude-opus-5.5');
  });

  it('a variável troca o principal e mantém a reserva', () => {
    expect(modelosDaTarefa('conversa', { MODELO_CONVERSA: 'anthropic/claude-sonnet-5.5' })).toEqual(
      ['anthropic/claude-sonnet-5.5', 'google/gemini-2.5-flash-lite'],
    );
  });

  it('principal igual à reserva não se repete na lista', () => {
    expect(
      modelosDaTarefa('conversa', { MODELO_CONVERSA: 'google/gemini-2.5-flash-lite' }),
    ).toEqual(['google/gemini-2.5-flash-lite']);
  });
});
