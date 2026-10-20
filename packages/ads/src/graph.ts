/**
 * O cliente da Graph API da Meta — ADR-0020.
 *
 * Fala o protocolo e nada mais: quem decide o que criar é o worker, e quem
 * decide se pode é o motor de autonomia. A classificação de erro vem do app
 * antigo, que a exercitou contra a API de verdade.
 */
export type ConfiguracaoDaGraph = {
  /** Versão da API, no formato `v23.0`. */
  versao: string;
  /** Injetável para teste. */
  buscar?: typeof fetch;
};

export type TipoDeErroDaMeta =
  /** Token vencido, revogado ou inválido: o cliente precisa conectar de novo. */
  | 'token'
  /** Limite de uso da API: tentar mais tarde, nunca em laço. */
  | 'limite'
  | 'outro';

export class ErroDaMeta extends Error {
  override readonly name = 'ErroDaMeta';
  constructor(
    readonly tipo: TipoDeErroDaMeta,
    readonly codigo: number | undefined,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/** Do app antigo: os códigos que a Meta usa para token inválido e para limite de uso. */
export function classificar(codigo: number | undefined, mensagem: string): TipoDeErroDaMeta {
  if (codigo !== undefined && [190, 102, 463, 467].includes(codigo)) return 'token';
  if (/OAuthException|access token|Session has expired/i.test(mensagem)) return 'token';
  if (codigo !== undefined && [4, 17, 32, 341, 613, 80000, 80004].includes(codigo)) return 'limite';
  if (/request limit|too many calls|rate limit/i.test(mensagem)) return 'limite';
  return 'outro';
}

export type Parametros = Record<string, string | number | boolean | object | undefined>;

export type Graph = {
  ler<T>(caminho: string, token: string, parametros?: Parametros): Promise<T>;
  /** Lê todas as páginas de uma lista, até `maximoDePaginas`. */
  lerTudo<T>(
    caminho: string,
    token: string,
    parametros?: Parametros,
    maximoDePaginas?: number,
  ): Promise<T[]>;
  escrever<T>(caminho: string, token: string, parametros: Parametros): Promise<T>;
  /** `DELETE` — hoje só a devolução das permissões (`{usuário}/permissions`). */
  apagar<T>(caminho: string, token: string, parametros?: Parametros): Promise<T>;
};

export function criarGraph(configuracao: ConfiguracaoDaGraph): Graph {
  const buscar = configuracao.buscar ?? fetch;
  const base = `https://graph.facebook.com/${configuracao.versao}`;

  async function chamar<T>(url: string, init: RequestInit): Promise<T> {
    const resposta = await buscar(url, init);
    const texto = await resposta.text();
    let json: { error?: { message?: string; code?: number; error_user_msg?: string } } & Record<
      string,
      unknown
    >;
    try {
      json = JSON.parse(texto) as typeof json;
    } catch {
      throw new ErroDaMeta(
        'outro',
        resposta.status,
        `resposta não é JSON (${String(resposta.status)})`,
      );
    }
    if (!resposta.ok || json.error !== undefined) {
      const mensagem =
        json.error?.error_user_msg ?? json.error?.message ?? `HTTP ${String(resposta.status)}`;
      const codigo = json.error?.code ?? resposta.status;
      throw new ErroDaMeta(classificar(codigo, mensagem), codigo, mensagem);
    }
    return json as T;
  }

  function corpo(token: string, parametros: Parametros): URLSearchParams {
    const formulario = new URLSearchParams({ access_token: token });
    for (const [chave, valor] of Object.entries(parametros)) {
      if (valor === undefined) continue;
      formulario.set(chave, typeof valor === 'object' ? JSON.stringify(valor) : String(valor));
    }
    return formulario;
  }

  return {
    ler<T>(caminho: string, token: string, parametros: Parametros = {}) {
      // O token vai no cabeçalho, não na URL: URL acaba em log.
      const url = new URL(`${base}/${caminho.replace(/^\//, '')}`);
      corpo('', parametros).forEach((valor, chave) => {
        if (chave !== 'access_token') url.searchParams.set(chave, valor);
      });
      // Sem token (a troca do código do OAuth), sem cabeçalho: "Bearer " vazio é recusado.
      return chamar<T>(
        url.toString(),
        token === '' ? {} : { headers: { Authorization: `Bearer ${token}` } },
      );
    },

    async lerTudo<T>(
      caminho: string,
      token: string,
      parametros: Parametros = {},
      maximoDePaginas = 5,
    ) {
      const itens: T[] = [];
      let pagina = await this.ler<{ data?: T[]; paging?: { next?: string } }>(
        caminho,
        token,
        parametros,
      );
      for (let i = 0; i < maximoDePaginas; i += 1) {
        itens.push(...(pagina.data ?? []));
        const proxima = pagina.paging?.next;
        if (proxima === undefined) break;
        pagina = await chamar(proxima, { headers: { Authorization: `Bearer ${token}` } });
      }
      return itens;
    },

    escrever<T>(caminho: string, token: string, parametros: Parametros) {
      return chamar<T>(`${base}/${caminho.replace(/^\//, '')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: corpo(token, parametros).toString(),
      });
    },

    apagar<T>(caminho: string, token: string, parametros: Parametros = {}) {
      const url = new URL(`${base}/${caminho.replace(/^\//, '')}`);
      corpo('', parametros).forEach((valor, chave) => {
        if (chave !== 'access_token') url.searchParams.set(chave, valor);
      });
      return chamar<T>(url.toString(), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    },
  };
}
