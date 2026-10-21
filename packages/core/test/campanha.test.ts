import { describe, expect, it } from 'vitest';
import {
  LIMITES_DA_CAMPANHA,
  OBJETIVOS_DA_CAMPANHA,
  avaliarPedido,
  emReais,
  pareceSim,
  comandoDeCampanha,
  resumoDaProposta,
  type PedidoDeCampanha,
} from '../src/campanha';

const COMPLETO: PedidoDeCampanha = {
  oQueAnunciar: 'bolo de pote',
  objetivo: 'mensagens',
  verbaDiariaEmReais: 20,
  dias: 7,
  cidade: 'Belo Horizonte',
  raioKm: 5,
  soACidade: null,
  cep: null,
  idadeMinima: 25,
  idadeMaxima: 55,
  post: 2,
};

describe('o pedido que o agente montou, conferido pelo código', () => {
  it('completo e dentro das regras: vira valores, com a verba em centavos inteiros', () => {
    const avaliado = avaliarPedido(COMPLETO);
    expect(avaliado).toEqual({
      tipo: 'pronto',
      valores: {
        oQueAnunciar: 'bolo de pote',
        objetivo: 'mensagens',
        verbaDiariaEmCentavos: 2000,
        verbaTotalEmCentavos: 14000,
        dias: 7,
        cidade: 'Belo Horizonte',
        raioKm: 5,
        soACidade: false,
        cep: null,
        idadeMinima: 25,
        idadeMaxima: 55,
        post: 2,
      },
    });
  });

  it('diz o que falta, sem inventar padrão para dinheiro', () => {
    const avaliado = avaliarPedido({ ...COMPLETO, verbaDiariaEmReais: null, post: null });
    expect(avaliado).toEqual({ tipo: 'faltando', campos: ['verbaDiariaEmReais', 'post'] });
  });

  it('objetivo fora da lista fechada é recusado', () => {
    const avaliado = avaliarPedido({ ...COMPLETO, objetivo: 'vendas_no_site' });
    expect(avaliado.tipo).toBe('recusado');
  });

  it('abaixo do piso do objetivo é recusado, e a mensagem diz o piso', () => {
    const piso = OBJETIVOS_DA_CAMPANHA.mensagens.pisoDiarioEmReais;
    const avaliado = avaliarPedido({ ...COMPLETO, verbaDiariaEmReais: piso - 1 });
    expect(avaliado.tipo).toBe('recusado');
    if (avaliado.tipo === 'recusado') expect(avaliado.motivo).toContain(emReais(piso * 100));
  });

  it('acima do teto do beta é recusado — erro de digitação não vira gasto', () => {
    const avaliado = avaliarPedido({
      ...COMPLETO,
      verbaDiariaEmReais: LIMITES_DA_CAMPANHA.verbaTotalMaximaEmReais,
      dias: 2,
    });
    expect(avaliado.tipo).toBe('recusado');
  });

  it('dias, idade e raio fora dos limites são recusados', () => {
    expect(avaliarPedido({ ...COMPLETO, dias: 0 }).tipo).toBe('recusado');
    expect(avaliarPedido({ ...COMPLETO, dias: 31 }).tipo).toBe('recusado');
    expect(avaliarPedido({ ...COMPLETO, idadeMinima: 16 }).tipo).toBe('recusado');
    expect(avaliarPedido({ ...COMPLETO, idadeMinima: 50, idadeMaxima: 30 }).tipo).toBe('recusado');
    expect(avaliarPedido({ ...COMPLETO, raioKm: 200 }).tipo).toBe('recusado');
  });

  it('idade e raio ausentes ganham o padrão aberto, porque não são dinheiro', () => {
    const avaliado = avaliarPedido({
      ...COMPLETO,
      idadeMinima: null,
      idadeMaxima: null,
      raioKm: null,
    });
    expect(avaliado.tipo).toBe('pronto');
    if (avaliado.tipo === 'pronto') {
      expect(avaliado.valores.idadeMinima).toBe(18);
      expect(avaliado.valores.idadeMaxima).toBe(65);
      expect(avaliado.valores.raioKm).toBe(LIMITES_DA_CAMPANHA.raioPadraoKm);
    }
  });

  it('a verba com centavos é arredondada para o centavo, nunca em float', () => {
    const avaliado = avaliarPedido({ ...COMPLETO, verbaDiariaEmReais: 15.333, dias: 3 });
    if (avaliado.tipo !== 'pronto') throw new Error(avaliado.tipo);
    expect(avaliado.valores.verbaDiariaEmCentavos).toBe(1533);
    expect(avaliado.valores.verbaTotalEmCentavos).toBe(4599);
  });
});

describe('o resumo que vai para o WhatsApp', () => {
  const texto = resumoDaProposta({
    negocio: 'Padaria Souza',
    objetivo: 'mensagens',
    verbaDiariaEmCentavos: 2000,
    verbaTotalEmCentavos: 14000,
    dias: 7,
    onde: 'até 5 km de Belo Horizonte',
    idadeMinima: 25,
    idadeMaxima: 55,
    anuncio: 'o post "Bolo de pote de ninho"',
    termino: new Date('2026-10-19T12:00:00-03:00'),
  });

  it('nomeia o negócio na pergunta, nunca só "confirma?"', () => {
    expect(texto).toMatch(/SIM.*Padaria Souza/s);
  });

  it('mostra a verba por dia e o total, com R$ e duas casas', () => {
    expect(texto).toContain('R$ 20,00 por dia');
    expect(texto).toContain('R$ 140,00');
  });

  it('diz até quando vai', () => {
    expect(texto).toContain('19/10');
  });

  const base = {
    negocio: 'Padaria Souza',
    objetivo: 'mensagens' as const,
    verbaDiariaEmCentavos: 2000,
    verbaTotalEmCentavos: 14000,
    dias: 7,
    onde: 'BH',
    idadeMinima: 25,
    idadeMaxima: 55,
    anuncio: 'o post',
    termino: new Date('2026-10-19T12:00:00-03:00'),
  };

  it('conta isenta não vê linha de taxa', () => {
    expect(texto).not.toContain('Taxa de gestão');
  });

  it('quem paga vê a taxa antes do SIM, e o SIM diz que vem um PIX', () => {
    const comTaxa = resumoDaProposta({
      ...base,
      taxa: { valorEmCentavos: 4200, pontosBase: 3000 },
    });
    expect(comTaxa).toContain('Taxa de gestão da Marketize: R$ 42,00 (30% sobre a verba do mês)');
    expect(comTaxa).toMatch(/SIM\*? para eu mandar o PIX da taxa.*Padaria Souza/s);
  });

  it('taxa coberta diz que está coberta, e não pede PIX', () => {
    const coberta = resumoDaProposta({ ...base, taxa: { valorEmCentavos: 0, pontosBase: 2000 } });
    expect(coberta).toContain('já coberta');
    expect(coberta).not.toContain('PIX');
  });
});

describe('o SIM', () => {
  it('aceita o sim de quem escreve rápido', () => {
    for (const sim of ['SIM', 'sim', 'Sim!', ' sim. ', 'SIM ✅', 'sim 👍']) {
      expect(pareceSim(sim)).toBe(true);
    }
  });

  it('não aceita o que não é um sim claro', () => {
    for (const outro of ['sim, mas muda a idade', 'simples', 'acho que sim', 'não', 'pode ser']) {
      expect(pareceSim(outro)).toBe(false);
    }
  });
});

describe('dinheiro em texto', () => {
  it('R$ com milhar e duas casas', () => {
    expect(emReais(0)).toBe('R$ 0,00');
    expect(emReais(1050)).toBe('R$ 10,50');
    expect(emReais(123456789)).toBe('R$ 1.234.567,89');
  });
});

describe('pausar, retomar e ver resultados pela conversa', () => {
  it('o comando sozinho confirma, com ou sem número', () => {
    expect(comandoDeCampanha('PAUSAR')).toEqual({
      tipo: 'pausar',
      confirmado: true,
      numero: undefined,
    });
    expect(comandoDeCampanha('pausar 2')).toEqual({ tipo: 'pausar', confirmado: true, numero: 2 });
    expect(comandoDeCampanha('Retomar!')).toEqual({
      tipo: 'retomar',
      confirmado: true,
      numero: undefined,
    });
  });

  it('o pedido em frase não executa: vira a pergunta', () => {
    for (const frase of [
      'quero pausar a campanha',
      'pode parar os anúncios?',
      'desliga o anúncio',
    ]) {
      expect(comandoDeCampanha(frase)).toEqual({
        tipo: 'pausar',
        confirmado: false,
        numero: undefined,
      });
    }
    expect(comandoDeCampanha('pode reativar a campanha')).toMatchObject({
      tipo: 'retomar',
      confirmado: false,
    });
  });

  it('a pergunta pelos números', () => {
    for (const frase of [
      'Como estão meus anúncios?',
      'como estão os meus anúncios?',
      'como está a minha campanha',
      'como andam as minhas campanhas',
      'como ta a campanha',
      'resultado da campanha',
      'relatório',
    ]) {
      expect(comandoDeCampanha(frase)).toEqual({ tipo: 'resultados' });
    }
  });

  it('na dúvida, não é comando', () => {
    for (const frase of [
      'quero anunciar o bolo de pote',
      'para quem é o anúncio?',
      'qual resultado posso esperar?',
      'pausa para o café',
      'sim',
    ]) {
      expect(comandoDeCampanha(frase)).toBeUndefined();
    }
  });
});
