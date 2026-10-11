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
  nome: 'Padaria Souza · bolo de pote',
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
