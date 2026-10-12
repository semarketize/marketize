import 'server-only';

import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import {
  cifrar,
  contasDeAnuncio,
  criarGraph,
  inspecionar,
  paginas,
  trocarCodigo,
  urlDeAutorizacao,
  type AppDeLogin,
} from '@marketize/ads';
import {
  codigosConferem,
  escolherAtivosDaMeta,
  gravarConexaoMeta,
  resumoDaConexaoMeta,
  type EscolhaGravada,
  type OpcoesDaMeta,
  type ResumoDaConexao,
} from '@marketize/db';
import { banco } from './banco';
import { abrirSessao } from './sessao';

/**
 * Conectar a conta da Meta pelo portal — ADR-0020 §3.
 *
 * O cliente clica em "Conectar com o Facebook", autoriza no app de login (não
 * o do WhatsApp), e volta para `/conectar/meta/retorno` com um código. O
 * código vira token, o token é **cifrado antes de ir para o banco**, e o que a
 * Meta mostrou (contas de anúncio e Páginas) fica guardado para a escolha.
 */

const COOKIE_DO_ESTADO = 'marketize_estado_meta';
const VERSAO = process.env['META_VERSAO'] ?? 'v23.0';

/** As permissões sem as quais não há campanha: ler a conta não basta, é preciso escrever. */
const PERMISSOES_ESSENCIAIS = ['ads_management', 'pages_show_list'] as const;

/**
 * Por onde a Meta devolve a pessoa — **o endereço que já está cadastrado** no
 * app de login (herança do app antigo, conferido pelo MCP da Meta em
 * 12/10/2026). O endereço precisa casar exatamente com um da lista de "URIs de
 * redirecionamento do OAuth válidos", e o MCP não escreve nessa lista; voltar
 * por este evita um passo no painel. A rota é a mesma de
 * `/conectar/meta/retorno`.
 */
const CAMINHO_DE_RETORNO = '/instagram/callback';

function appDeLogin(origem: string): AppDeLogin | undefined {
  const appId = process.env['META_LOGIN_APP_ID']?.trim() ?? '';
  const appSecret = process.env['META_LOGIN_APP_SECRET']?.trim() ?? '';
  if (appId === '' || appSecret === '') return undefined;
  // Do ambiente quando existe; da requisição em desenvolvimento, onde é o
  // localhost (que só funciona se também estiver cadastrado no app).
  const portal = (process.env['URL_DO_PORTAL'] ?? origem).replace(/\/+$/, '');
  return {
    appId,
    appSecret,
    configId: process.env['META_LOGIN_CONFIG_ID']?.trim() || undefined,
    redirectUri: `${portal}${CAMINHO_DE_RETORNO}`,
  };
}

/** Se o portal tem o que precisa para abrir a janela da Meta. */
export function conexaoDisponivel(): boolean {
  return (
    (process.env['META_LOGIN_APP_ID']?.trim() ?? '') !== '' &&
    (process.env['META_LOGIN_APP_SECRET']?.trim() ?? '') !== '' &&
    (process.env['CHAVE_DOS_TOKENS_META']?.trim() ?? '') !== ''
  );
}

export type Inicio = { tipo: 'ir'; url: string } | { tipo: 'entrar' } | { tipo: 'indisponivel' };

/**
 * O endereço da janela da Meta, com um `state` sorteado e guardado em cookie.
 *
 * O `state` é o que impede outro site de forjar o retorno: sem ele, alguém
 * mandaria a vítima para `/conectar/meta/retorno?code=<código do atacante>`,
 * e a conta de anúncio **do atacante** ficaria ligada ao negócio da vítima —
 * as campanhas dela subiriam lá.
 */
export async function iniciarConexao(origem: string): Promise<Inicio> {
  if ((await abrirSessao()) === undefined) return { tipo: 'entrar' };
  const app = appDeLogin(origem);
  if (app === undefined || !conexaoDisponivel()) return { tipo: 'indisponivel' };

  const estado = randomBytes(24).toString('base64url');
  (await cookies()).set(COOKIE_DO_ESTADO, estado, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    // `lax`: o retorno é uma navegação vinda do facebook.com, e `strict`
    // deixaria o cookie para trás exatamente nela.
    sameSite: 'lax',
    // A raiz, porque o retorno chega em `/instagram/callback`, fora de
    // `/conectar/meta` — com o caminho estreito o cookie ficaria para trás.
    path: '/',
    maxAge: 10 * 60,
  });
  return { tipo: 'ir', url: urlDeAutorizacao(app, estado, VERSAO) };
}

/** Os desfechos nomeados do ADR-0003 §8 e o quinto estado do ADR-0012 — nenhum é "erro genérico". */
export type Desfecho =
  'sucesso' | 'escolher' | 'sem_permissao' | 'sem_conta' | 'sem_pagina' | 'recusado' | 'falhou';

/** O retorno da Meta: confere o `state`, troca o código, guarda e, se der, escolhe sozinho. */
export async function concluirConexao(
  origem: string,
  parametros: URLSearchParams,
): Promise<Desfecho | 'entrar'> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return 'entrar';

  const jarra = await cookies();
  const esperado = jarra.get(COOKIE_DO_ESTADO)?.value;
  jarra.delete({ name: COOKIE_DO_ESTADO, path: '/' });

  const estado = parametros.get('state') ?? '';
  if (esperado === undefined || !codigosConferem(estado, esperado)) return 'recusado';

  // A pessoa fechou a janela, ou recusou: a Meta volta com `error`.
  const codigo = parametros.get('code');
  if (parametros.get('error') !== null || codigo === null) return 'recusado';

  const app = appDeLogin(origem);
  const chave = process.env['CHAVE_DOS_TOKENS_META']?.trim() ?? '';
  if (app === undefined || chave === '') return 'falhou';

  try {
    const graph = criarGraph({ versao: VERSAO });
    const recebido = await trocarCodigo(graph, app, codigo);
    const inspecionado = await inspecionar(graph, app, recebido.token);
    if (!PERMISSOES_ESSENCIAIS.every((p) => inspecionado.escopos.includes(p))) {
      return 'sem_permissao';
    }

    const [contas, paginasDaPessoa] = await Promise.all([
      contasDeAnuncio(graph, recebido.token),
      paginas(graph, recebido.token),
    ]);
    const opcoes: OpcoesDaMeta = { contas, paginas: paginasDaPessoa };

    await gravarConexaoMeta(banco(), {
      accountId: sessao.accountId,
      tokenCifrado: cifrar(recebido.token, chave),
      tipoDeToken: inspecionado.tipo,
      tokenExpiraEm: recebido.expiraEm,
      escopos: inspecionado.escopos,
      usuarioMetaId: inspecionado.usuarioId,
      opcoes,
    });

    const ativas = contas.filter((c) => c.status === 1);
    const comInstagram = paginasDaPessoa.filter((p) => p.instagram !== undefined);
    if (ativas.length === 0) return 'sem_conta';
    // ADR-0012: Instagram sem Página se descobre **aqui**, antes de qualquer
    // pagamento — o anúncio exige `page_id` junto do `instagram_user_id`.
    if (comInstagram.length === 0) return 'sem_pagina';

    const [conta] = ativas;
    const [pagina] = comInstagram;
    if (ativas.length === 1 && comInstagram.length === 1 && conta && pagina) {
      const escolha = await escolherAtivosDaMeta(banco(), {
        accountId: sessao.accountId,
        contaDeAnuncioId: conta.id,
        paginaId: pagina.id,
      });
      return escolha.ok ? 'sucesso' : 'escolher';
    }
    return 'escolher';
  } catch (erro) {
    console.error('[conectar-meta] o retorno falhou', erro);
    return 'falhou';
  }
}

export type ConexaoNoPortal = {
  resumo: ResumoDaConexao | undefined;
  /** As opções que a pessoa pode escolher: contas ativas e Páginas com Instagram. */
  contas: OpcoesDaMeta['contas'];
  paginas: OpcoesDaMeta['paginas'];
};

export async function lerConexao(): Promise<ConexaoNoPortal> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return { resumo: undefined, contas: [], paginas: [] };
  const resumo = await resumoDaConexaoMeta(banco(), {
    accountId: sessao.accountId,
    userId: sessao.userId,
  });
  return {
    resumo,
    contas: (resumo?.opcoes.contas ?? []).filter((c) => c.status === 1),
    paginas: (resumo?.opcoes.paginas ?? []).filter((p) => p.instagram !== undefined),
  };
}

/** A escolha da pessoa — conferida no banco contra as opções que a Meta mostrou. */
export async function escolher(
  contaDeAnuncioId: string,
  paginaId: string,
): Promise<EscolhaGravada> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return { ok: false, motivo: 'sem_conexao' };
  return escolherAtivosDaMeta(banco(), { accountId: sessao.accountId, contaDeAnuncioId, paginaId });
}
