import { describe, expect, it } from 'vitest';
import { classificar, criarGraph, ErroDaMeta } from '../src/graph';
import { cifrar, decifrar } from '../src/cifra';
import { urlDeAutorizacao } from '../src/oauth';
import {
  subirCampanha,
  TetoNaoConfere,
  type EspecificacaoDaCampanha,
  type Progresso,
} from '../src/campanha';
import { nomeNaMeta } from '../src/nomenclatura';
import { RAIO_MINIMO_DA_CIDADE_KM, raioValido } from '../src/campanha';
import { revogarAcesso } from '../src/oauth';

type Chamada = { metodo: string; caminho: string; corpo: Record<string, string> };

/** Uma Meta de mentira: responde por caminho e guarda o que recebeu. */
function metaDeMentira(respostas: (c: Chamada) => unknown, chamadas: Chamada[] = []) {
  const buscar = (async (url: string, init: RequestInit = {}) => {
    const u = new URL(url);
    const corpo = Object.fromEntries(
      new URLSearchParams((init.body as string | undefined) ?? '').entries(),
    );
    const chamada = {
      metodo: init.method ?? 'GET',
      caminho: u.pathname.replace('/v23.0/', ''),
      corpo,
    };
    chamadas.push(chamada);
    const r = respostas(chamada);
    return new Response(JSON.stringify(r), {
      status: (r as { error?: unknown }).error ? 400 : 200,
    });
  }) as unknown as typeof fetch;
  return { graph: criarGraph({ versao: 'v23.0', buscar }), chamadas };
}

const ESPEC: EspecificacaoDaCampanha = {
  contaId: 'act_1',
  paginaId: 'pg1',
  instagramId: 'ig1',
  assunto: 'bolo de pote',
  objetivo: 'mensagens',
  verbaTotalEmCentavos: 30000,
  inicio: new Date('2026-10-14T12:00:00Z'),
  termino: new Date('2026-10-31T23:59:00Z'),
  idadeMinima: 18,
  idadeMaxima: 60,
  local: { tipo: 'raio', latitude: -19.93, longitude: -43.93, raioKm: 3 },
  criativo: { tipo: 'post', postId: 'm1' },
};

function respostasNormais(c: Chamada): unknown {
  if (c.metodo === 'GET') return { lifetime_budget: '30000' };
  if (c.caminho.endsWith('/campaigns')) return { id: 'c1' };
  if (c.caminho.endsWith('/adsets')) return { id: 's1' };
  if (c.caminho.endsWith('/adcreatives')) return { id: 'cr1' };
  if (c.caminho.endsWith('/ads')) return { id: 'a1' };
  return { success: true };
}

describe('subir a campanha', () => {
  it('cria na ordem, confere o teto e liga os três níveis', async () => {
    const { graph, chamadas } = metaDeMentira(respostasNormais);
    const gravados: Progresso[] = [];

    const final = await subirCampanha(graph, 't', ESPEC, {}, async (p) => {
      gravados.push(p);
    });

    expect(final).toEqual({
      campanhaId: 'c1',
      conjuntoId: 's1',
      criativoId: 'cr1',
      anuncioId: 'a1',
      ligada: true,
    });
    expect(chamadas.map((c) => `${c.metodo} ${c.caminho}`)).toEqual([
      'POST act_1/campaigns',
      'GET c1',
      'POST act_1/adsets',
      'POST act_1/adcreatives',
      'POST act_1/ads',
      'POST c1',
      'POST s1',
      'POST a1',
    ]);
    expect(chamadas[0]?.corpo['lifetime_budget']).toBe('30000');
    expect(chamadas[0]?.corpo['status']).toBe('PAUSED');
    // O criativo usa instagram_user_id com page_id — nunca o instagram_actor_id, morto desde 09/09/2025.
    expect(chamadas[3]?.corpo).toMatchObject({
      object_id: 'pg1',
      instagram_user_id: 'ig1',
      source_instagram_media_id: 'm1',
    });
    expect(JSON.stringify(chamadas)).not.toContain('instagram_actor_id');
    expect(gravados.length).toBeGreaterThanOrEqual(5);
  });

  it('os quatro níveis nascem com a marca, e nenhum caminho os nomeia sem ela', async () => {
    const { graph, chamadas } = metaDeMentira(respostasNormais);

    await subirCampanha(graph, 't', ESPEC, {}, async () => {});

    const nomes = chamadas.filter((c) => c.corpo['name'] !== undefined).map((c) => c.corpo['name']);
    expect(nomes).toEqual([
      'MKTZE - ENGAGEMENT | WHATSAPP | 2026-10-14 a 2026-10-31 | bolo de pote',
      'MKTZE - ENGAGEMENT | WHATSAPP | 2026-10-14 a 2026-10-31 | bolo de pote | público',
      'MKTZE - ENGAGEMENT | WHATSAPP | 2026-10-14 a 2026-10-31 | bolo de pote | criativo',
      'MKTZE - ENGAGEMENT | WHATSAPP | 2026-10-14 a 2026-10-31 | bolo de pote | anúncio',
    ]);
  });

  it('retomada depois de cair no meio não cria uma segunda campanha', async () => {
    const { graph, chamadas } = metaDeMentira(respostasNormais);

    await subirCampanha(graph, 't', ESPEC, { campanhaId: 'c1', conjuntoId: 's1' }, async () => {});

    expect(chamadas.filter((c) => c.caminho.endsWith('/campaigns'))).toHaveLength(0);
    expect(chamadas.filter((c) => c.caminho.endsWith('/adsets'))).toHaveLength(0);
    expect(chamadas.filter((c) => c.caminho.endsWith('/ads'))).toHaveLength(1);
  });

  it('teto lido de volta diferente do pedido: para antes de criar o resto e antes de ligar', async () => {
    const { graph, chamadas } = metaDeMentira((c) =>
      c.metodo === 'GET' ? { lifetime_budget: '300000' } : respostasNormais(c),
    );

    await expect(subirCampanha(graph, 't', ESPEC, {}, async () => {})).rejects.toBeInstanceOf(
      TetoNaoConfere,
    );
    expect(chamadas.some((c) => c.corpo['status'] === 'ACTIVE')).toBe(false);
    expect(chamadas.some((c) => c.caminho.endsWith('/adsets'))).toBe(false);
  });

  it('foto da conversa: sobe a imagem e usa o hash no criativo', async () => {
    const { graph, chamadas } = metaDeMentira((c) =>
      c.caminho.endsWith('/adimages') ? { images: { foto: { hash: 'h1' } } } : respostasNormais(c),
    );

    await subirCampanha(
      graph,
      't',
      { ...ESPEC, criativo: { tipo: 'imagem', base64: 'AAAA', texto: 'Bolo de pote' } },
      {},
      async () => {},
    );

    const criativo = chamadas.find((c) => c.caminho.endsWith('/adcreatives'));
    expect(criativo?.corpo['object_story_spec']).toContain('"image_hash":"h1"');
    expect(criativo?.corpo['object_story_spec']).toContain('"instagram_user_id":"ig1"');
  });
});

describe('erro da Meta', () => {
  it.each([
    [190, 'Error validating access token', 'token'],
    [17, 'User request limit reached', 'limite'],
    [100, 'Invalid parameter', 'outro'],
  ])('código %i vira "%s"', (codigo, mensagem, tipo) => {
    expect(classificar(codigo, mensagem)).toBe(tipo);
  });

  it('a mensagem legível da Meta chega no erro', async () => {
    const { graph } = metaDeMentira(() => ({
      error: { code: 100, message: 'x', error_user_msg: 'A conta não tem forma de pagamento' },
    }));
    const erro = await graph.escrever('act_1/campaigns', 't', {}).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDaMeta);
    expect((erro as ErroDaMeta).message).toBe('A conta não tem forma de pagamento');
  });
});

describe('o token cifrado', () => {
  it('volta igual com a mesma chave', () => {
    expect(decifrar(cifrar('EAAB-token', 'segredo'), 'segredo')).toBe('EAAB-token');
  });

  it('não abre com outra chave, e adulteração é detectada', () => {
    const guardado = cifrar('EAAB-token', 'segredo');
    expect(() => decifrar(guardado, 'outra')).toThrow();
    const partes = guardado.split(':');
    const adulterado = [partes[0], partes[1], partes[2], Buffer.from('xx').toString('base64')].join(
      ':',
    );
    expect(() => decifrar(adulterado, 'segredo')).toThrow();
  });

  it('o mesmo token cifrado duas vezes sai diferente', () => {
    expect(cifrar('EAAB', 's')).not.toBe(cifrar('EAAB', 's'));
  });
});

describe('o link de login', () => {
  const APP = {
    appId: '1',
    appSecret: 's',
    redirectUri: 'https://app.semarketize.com/conectar/meta/retorno',
  };

  it('login comum pede as permissões no link', () => {
    const url = new URL(urlDeAutorizacao(APP, 'estado', 'v23.0'));
    expect(url.searchParams.get('scope')).toContain('ads_management');
    expect(url.searchParams.get('state')).toBe('estado');
  });

  it('Login for Business usa a configuração, sem lista de permissões', () => {
    const url = new URL(urlDeAutorizacao({ ...APP, configId: '99' }, 'estado', 'v23.0'));
    expect(url.searchParams.get('config_id')).toBe('99');
    expect(url.searchParams.has('scope')).toBe(false);
  });
});

describe('as métricas e o estado de uma campanha (B9)', () => {
  it('lê a campanha pelo id, com o período pedido, e o gasto vira centavos', async () => {
    const { metricasDaCampanha } = await import('../src/metricas');
    let url = '';
    const buscar = (async (u: string) => {
      url = u;
      return new Response(
        JSON.stringify({
          data: [
            {
              spend: '37.15',
              reach: '1200',
              impressions: '2500',
              clicks: '48',
              actions: [
                { action_type: 'link_click', value: '40' },
                { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '9' },
              ],
            },
          ],
        }),
      );
    }) as unknown as typeof fetch;

    const m = await metricasDaCampanha(
      criarGraph({ versao: 'v23.0', buscar }),
      't',
      'camp_1',
      'mensagens',
      '7dias',
    );

    expect(url).toContain('/camp_1/insights');
    expect(url).toContain('date_preset=last_7d');
    expect(m).toEqual({
      gastoEmCentavos: 3715,
      alcance: 1200,
      impressoes: 2500,
      cliques: 48,
      resultados: 9,
    });
  });

  it('sem a ação do objetivo na resposta, o resultado é zero — nunca inventado', async () => {
    const { metricasDaCampanha } = await import('../src/metricas');
    const { graph } = metaDeMentira(() => ({ data: [{ spend: '1.00', reach: '10' }] }));
    const m = await metricasDaCampanha(graph, 't', 'camp_1', 'mensagens', 'hoje');
    expect(m.resultados).toBe(0);
    expect(m.gastoEmCentavos).toBe(100);
  });

  it('campanha sem dado ainda devolve zeros', async () => {
    const { metricasDaCampanha } = await import('../src/metricas');
    const { graph } = metaDeMentira(() => ({ data: [] }));
    expect(await metricasDaCampanha(graph, 't', 'camp_1', 'alcance', 'tudo')).toEqual({
      gastoEmCentavos: 0,
      alcance: 0,
      impressoes: 0,
      cliques: 0,
      resultados: 0,
    });
  });

  it('o estado pausado pelo Gerenciador também aparece, e o desconhecido pede atenção', async () => {
    const { estadoNaMeta } = await import('../src/metricas');
    const estados: Record<string, string> = { a: 'CAMPAIGN_PAUSED', b: 'WITH_ISSUES', c: 'ACTIVE' };
    const { graph } = metaDeMentira((c) => ({ effective_status: estados[c.caminho] }));
    expect(await estadoNaMeta(graph, 't', 'a')).toBe('pausada');
    expect(await estadoNaMeta(graph, 't', 'b')).toBe('com_problema');
    expect(await estadoNaMeta(graph, 't', 'c')).toBe('ativa');
  });

  it('retomar liga de novo, sem mexer no orçamento', async () => {
    const { retomar } = await import('../src/campanha');
    const chamadas: Chamada[] = [];
    const { graph } = metaDeMentira(() => ({ success: true }), chamadas);
    await retomar(graph, 't', 'camp_1');
    expect(chamadas).toEqual([
      { metodo: 'POST', caminho: 'camp_1', corpo: { access_token: 't', status: 'ACTIVE' } },
    ]);
  });
});

describe('o nome na Meta', () => {
  const BASE = {
    objetivo: 'mensagens' as const,
    inicio: new Date('2026-10-14T12:00:00Z'),
    termino: new Date('2026-10-31T23:59:00Z'),
    assunto: 'bolo de pote',
  };

  it('cada objetivo diz para onde manda, e o alcance diz o que otimiza', () => {
    expect(nomeNaMeta(BASE)).toBe(
      'MKTZE - ENGAGEMENT | WHATSAPP | 2026-10-14 a 2026-10-31 | bolo de pote',
    );
    expect(nomeNaMeta({ ...BASE, objetivo: 'visitas_ao_perfil' })).toContain(
      'MKTZE - TRAFFIC | INSTAGRAM_PROFILE |',
    );
    expect(nomeNaMeta({ ...BASE, objetivo: 'alcance' })).toContain('MKTZE - AWARENESS | REACH |');
  });

  it('a data é a de Brasília, não a do UTC', () => {
    // 02:30 em Londres é 23:30 do dia anterior aqui. Sem o fuso, a campanha
    // criada à noite nasceria com a data de amanhã no nome.
    expect(nomeNaMeta({ ...BASE, inicio: new Date('2026-10-15T02:30:00Z') })).toContain(
      '| 2026-10-14 a ',
    );
  });

  it('assunto com quebra de linha, barra e espaço dobrado não quebra os campos', () => {
    const nome = nomeNaMeta({ ...BASE, assunto: ' bolo\n de  pote | promoção ' });
    expect(nome.split(' | ')).toHaveLength(4);
    expect(nome.endsWith('| bolo de pote promoção')).toBe(true);
  });

  it('assunto comprido é cortado, e o resto do nome continua inteiro', () => {
    const nome = nomeNaMeta({ ...BASE, assunto: 'a'.repeat(200) });
    expect(nome.startsWith('MKTZE - ENGAGEMENT | WHATSAPP | 2026-10-14 a 2026-10-31 | ')).toBe(
      true,
    );
    expect(nome.length).toBeLessThanOrEqual(130);
    expect(nome.endsWith('…')).toBe(true);
  });

  it('assunto vazio não deixa o nome terminar no separador', () => {
    expect(nomeNaMeta({ ...BASE, assunto: '   ' }).endsWith('| campanha')).toBe(true);
  });
});

describe('devolver as permissões', () => {
  it('apaga as permissões do dono do token, e `me` quando não se sabe quem é', async () => {
    const { graph, chamadas } = metaDeMentira(() => ({ success: true }));

    await revogarAcesso(graph, 't', '1234');
    await revogarAcesso(graph, 't', undefined);
    await revogarAcesso(graph, 't', '');

    expect(chamadas.map((c) => `${c.metodo} ${c.caminho}`)).toEqual([
      'DELETE 1234/permissions',
      'DELETE me/permissions',
      'DELETE me/permissions',
    ]);
  });

  it('token já morto chega como ErroDaMeta de token, não como erro genérico', async () => {
    const { graph } = metaDeMentira(() => ({
      error: { code: 190, message: 'Error validating access token' },
    }));

    await expect(revogarAcesso(graph, 't', 'me')).rejects.toMatchObject({
      name: 'ErroDaMeta',
      tipo: 'token',
    });
  });
});

describe('o raio que a Meta aceita', () => {
  /*
    Dois jeitos de mirar, dois limites: um ponto de latitude e longitude aceita
    de 1 a 80 km; a chave de uma cidade, de 17 a 80. Mandar 5 km numa cidade é
    o que recusou duas campanhas em 20/10/2026.
  */
  it('em volta de um endereço, o raio pedido é o raio mandado', () => {
    const local = { tipo: 'raio' as const, latitude: -12.2, longitude: -38.9, raioKm: 3 };
    expect(raioValido(local)).toBe(3);
  });

  it('em volta de uma cidade, sobe para o piso da Meta', () => {
    expect(raioValido({ tipo: 'cidade', chave: '267730', raioKm: 5 })).toBe(
      RAIO_MINIMO_DA_CIDADE_KM,
    );
    expect(raioValido({ tipo: 'cidade', chave: '267730', raioKm: 40 })).toBe(40);
  });

  it('o piso chega no público que vai para a Meta, não só na função', async () => {
    const { graph, chamadas } = metaDeMentira(respostasNormais);

    await subirCampanha(
      graph,
      't',
      { ...ESPEC, local: { tipo: 'cidade', chave: '267730', raioKm: 5 } },
      {},
      async () => {},
    );

    const conjunto = chamadas.find((c) => c.caminho.endsWith('/adsets'));
    expect(conjunto?.corpo['targeting']).toContain(`"radius":${String(RAIO_MINIMO_DA_CIDADE_KM)}`);
    expect(conjunto?.corpo['targeting']).toContain('"key":"267730"');
  });
});

describe('as miras que a Meta aceita, e o que ela não pode expandir', () => {
  async function targetingDe(local: EspecificacaoDaCampanha['local']) {
    const { graph, chamadas } = metaDeMentira(respostasNormais);
    await subirCampanha(graph, 't', { ...ESPEC, local }, {}, async () => {});
    return chamadas.find((c) => c.caminho.endsWith('/adsets'))?.corpo['targeting'] ?? '';
  }

  it('cidade com raio manda o raio; cidade sem raio não manda campo de raio nenhum', async () => {
    const comRaio = await targetingDe({ tipo: 'cidade', chave: '267730', raioKm: 20 });
    expect(comRaio).toContain('"radius":20');

    // "Anuncia só em Feira de Santana": a cidade e mais nada. Mandar raio
    // aqui é entregar as cidades vizinhas sem ninguém ter pedido.
    const soACidade = await targetingDe({ tipo: 'cidade', chave: '267730' });
    expect(soACidade).toContain('"cities":[{"key":"267730"}]');
    expect(soACidade).not.toContain('radius');
    expect(soACidade).not.toContain('undefined');
  });

  it('CEP vai como CEP, sem raio, porque a Meta não aceita raio em CEP', async () => {
    const alvo = await targetingDe({ tipo: 'cep', chave: 'BR:44001-000' });
    expect(alvo).toContain('"zips":[{"key":"BR:44001-000"}]');
    expect(alvo).not.toContain('radius');
  });

  it('endereço escrito vira ponto com raio, e aceita raio de bairro', async () => {
    const alvo = await targetingDe({
      tipo: 'endereco',
      endereco: 'Centro, Feira de Santana',
      raioKm: 2,
    });
    expect(alvo).toContain('"address_string":"Centro, Feira de Santana"');
    expect(alvo).toContain('"radius":2');
  });

  /*
    O que o Marco pediu em 20/10/2026: "para não acontecer de a gente colocar a
    localização que é para ser em um determinado local e a campanha acabar
    expandindo para outras localizações, porque tem alguma dessas
    funcionalidades advantage que estão ativas."
  */
  it('os dois botões de expansão vão desligados por escrito, em toda campanha', async () => {
    for (const local of [
      { tipo: 'raio', latitude: -12.2, longitude: -38.9, raioKm: 3 },
      { tipo: 'endereco', endereco: 'Centro, Feira de Santana', raioKm: 2 },
      { tipo: 'cidade', chave: '267730' },
      { tipo: 'cep', chave: 'BR:44001-000' },
    ] as EspecificacaoDaCampanha['local'][]) {
      const alvo = await targetingDe(local);
      // `advantage_audience` vale 1 por omissão desde a v23.0, e ligado zera a
      // faixa de idade confirmada. `individual_setting.geo` é o que entrega o
      // anúncio fora do lugar escolhido.
      expect(alvo).toContain('"advantage_audience":0');
      expect(alvo).toContain('"individual_setting":{"geo":0}');
    }
  });
});
