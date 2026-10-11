import { describe, expect, it } from 'vitest';
import { PROMPT_DO_ESTRATEGISTA, escreverPlano } from '../src/estrategista';
import type { Briefing } from '@marketize/core/briefing';
import { CONSUMO_DE_TESTE, modeloFalso } from '../src/teste';

const COMPLETO: Briefing = {
  nomeDoNegocio: 'Padaria Souza',
  segmento: 'padaria',
  ondeFica: 'Savassi, Belo Horizonte',
  raio: 'uns 3 km',
  publico: 'gente do bairro indo para o trabalho',
  oQueMaisVende: 'pão na chapa e bolo por encomenda',
  objetivo: 'encher a tarde, que é vazia',
  verbaMensal: 1200,
};

const SECAO = { titulo: 'Quem vamos alcançar', corpo: 'Gente num raio de 3 km.' };

describe('o Estrategista', () => {
  it('briefing incompleto não chega ao modelo', async () => {
    const modelo = modeloFalso();

    const resultado = await escreverPlano(modelo, {
      nomeDoNegocio: 'Padaria Souza',
      briefing: { ...COMPLETO, verbaMensal: null },
    });

    expect(resultado).toMatchObject({ tipo: 'falhou', motivo: 'briefing_incompleto' });
    expect(modelo.pedidos).toHaveLength(0);
  });

  it('pede esforço alto, e o briefing vai depois do cache', async () => {
    const modelo = modeloFalso();
    modelo.responder({
      tipo: 'ok',
      saida: { resumo: 'Padaria de bairro.', secoes: [SECAO, SECAO, SECAO] },
      consumo: CONSUMO_DE_TESTE,
    });

    const resultado = await escreverPlano(modelo, {
      nomeDoNegocio: 'Padaria Souza',
      briefing: COMPLETO,
    });

    expect(resultado.tipo).toBe('ok');
    const pedido = modelo.pedidos[0];
    expect(pedido?.esforco).toBe('high');
    expect(pedido?.sistemaEstavel).toBe(PROMPT_DO_ESTRATEGISTA);
    expect(PROMPT_DO_ESTRATEGISTA).not.toContain('Padaria Souza');
    expect(pedido?.sistemaVariavel).toContain('Padaria Souza');
    expect(pedido?.sistemaVariavel).toContain('R$ 1200 por mês');
  });

  it.each([2, 6])('plano com %i seções é recusado', async (quantas) => {
    const modelo = modeloFalso();
    modelo.responder({
      tipo: 'ok',
      saida: { resumo: 'Resumo.', secoes: Array.from({ length: quantas }, () => SECAO) },
      consumo: CONSUMO_DE_TESTE,
    });

    const resultado = await escreverPlano(modelo, {
      nomeDoNegocio: 'Padaria Souza',
      briefing: COMPLETO,
    });

    expect(resultado).toMatchObject({ tipo: 'falhou', motivo: 'fora_do_formato' });
  });
});
