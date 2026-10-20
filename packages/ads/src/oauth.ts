import type { Graph } from './graph';

/**
 * O login do cliente com o Facebook, no app de login (não o do WhatsApp) —
 * ADR-0020 §2 e §3.
 *
 * Duas formas, decididas pela configuração: com `configId`, o Facebook Login
 * for Business (as permissões vêm da configuração no painel da Meta); sem ele,
 * o login comum, com a lista de permissões no próprio link — o que o app
 * antigo fazia.
 */
export type AppDeLogin = {
  appId: string;
  appSecret: string;
  /** Só com Facebook Login for Business. */
  configId?: string | undefined;
  /** Tem de estar cadastrado no app, exatamente igual (guia, Parte 2.2). */
  redirectUri: string;
};

export const PERMISSOES = [
  'ads_management',
  'ads_read',
  'business_management',
  'pages_show_list',
  'pages_read_engagement',
  'instagram_basic',
] as const;

/** O endereço da janela de login. O `state` é o que impede outro site de forjar o retorno. */
export function urlDeAutorizacao(app: AppDeLogin, state: string, versao: string): string {
  const url = new URL(`https://www.facebook.com/${versao}/dialog/oauth`);
  url.searchParams.set('client_id', app.appId);
  url.searchParams.set('redirect_uri', app.redirectUri);
  url.searchParams.set('state', state);
  url.searchParams.set('response_type', 'code');
  if (app.configId !== undefined && app.configId !== '') {
    url.searchParams.set('config_id', app.configId);
  } else {
    url.searchParams.set('scope', PERMISSOES.join(','));
  }
  return url.toString();
}

export type TokenRecebido = {
  token: string;
  /** `undefined` quando não vence — o token de usuário de sistema do Login for Business. */
  expiraEm: Date | undefined;
};

/** Troca o código do retorno pelo token, e já estende para o de longa duração quando cabe. */
export async function trocarCodigo(
  graph: Graph,
  app: AppDeLogin,
  codigo: string,
  agora: Date = new Date(),
): Promise<TokenRecebido> {
  const curto = await graph.ler<{ access_token: string; expires_in?: number }>(
    'oauth/access_token',
    '',
    {
      client_id: app.appId,
      client_secret: app.appSecret,
      redirect_uri: app.redirectUri,
      code: codigo,
    },
  );
  return estender(graph, app, curto.access_token, agora);
}

/**
 * O token de longa duração (60 dias). Usado também para renovar antes de
 * vencer — o app antigo renovava quando faltavam menos de 7 dias.
 */
export async function estender(
  graph: Graph,
  app: AppDeLogin,
  token: string,
  agora: Date = new Date(),
): Promise<TokenRecebido> {
  const longo = await graph.ler<{ access_token: string; expires_in?: number }>(
    'oauth/access_token',
    '',
    {
      grant_type: 'fb_exchange_token',
      client_id: app.appId,
      client_secret: app.appSecret,
      fb_exchange_token: token,
    },
  );
  return {
    token: longo.access_token,
    expiraEm:
      longo.expires_in === undefined || longo.expires_in === 0
        ? undefined
        : new Date(agora.getTime() + longo.expires_in * 1000),
  };
}

export type TokenInspecionado = {
  valido: boolean;
  tipo: string;
  escopos: string[];
  usuarioId: string | undefined;
};

/** O que a Meta diz do token: se vale, de que tipo é e que permissões a pessoa concedeu. */
export async function inspecionar(
  graph: Graph,
  app: AppDeLogin,
  token: string,
): Promise<TokenInspecionado> {
  const { data } = await graph.ler<{
    data: { is_valid?: boolean; type?: string; scopes?: string[]; user_id?: string };
  }>('debug_token', `${app.appId}|${app.appSecret}`, { input_token: token });
  return {
    valido: data.is_valid === true,
    tipo: data.type ?? 'desconhecido',
    escopos: data.scopes ?? [],
    usuarioId: data.user_id,
  };
}

/**
 * Devolve as permissões: a Meta tira a Marketize da lista de "Aplicativos e
 * sites" da pessoa, e o token morre na hora.
 *
 * **É o que faz "desconectar" significar a mesma coisa nos dois lados.** Sem
 * esta chamada, apagar a conexão aqui deixaria a Marketize autorizada lá —
 * a pessoa veria o nosso app na lista dela depois de ter clicado em
 * desconectar, e teria razão em não acreditar na tela.
 *
 * `me` resolve o dono do token quando não se sabe o id do usuário.
 */
export async function revogarAcesso(
  graph: Graph,
  token: string,
  usuarioId: string | undefined,
): Promise<void> {
  await graph.apagar(
    `${usuarioId === undefined || usuarioId === '' ? 'me' : usuarioId}/permissions`,
    token,
  );
}
