import type { Graph } from './graph';

/**
 * O que existe na Meta do cliente, depois que ele conecta — ADR-0020 §3.
 * Só leitura: é o que o portal mostra para escolher e o que o agente recebe
 * pronto (ADR-0020 §4).
 */
export type ContaDeAnuncio = {
  /** Com o prefixo `act_`, como a API pede nas escritas. */
  id: string;
  nome: string;
  moeda: string;
  /** 1 é ativa. Qualquer outro valor (desativada, sem pagamento, em análise) impede anunciar. */
  status: number;
};

export type Pagina = {
  id: string;
  nome: string;
  /** O Instagram profissional ligado à Página. Sem ele, não há anúncio no Instagram (ADR-0012). */
  instagram: { id: string; usuario: string } | undefined;
  /** De onde sai o raio do anúncio, quando a Página tem endereço. */
  local: { latitude: number; longitude: number; cidade: string | undefined } | undefined;
};

export type PostDoInstagram = {
  id: string;
  legenda: string;
  tipo: string;
  imagem: string | undefined;
  link: string;
  publicadoEm: string;
};

export async function contasDeAnuncio(graph: Graph, token: string): Promise<ContaDeAnuncio[]> {
  const contas = await graph.lerTudo<{
    id: string;
    name?: string;
    currency?: string;
    account_status?: number;
  }>('me/adaccounts', token, { fields: 'id,name,currency,account_status', limit: 50 });
  return contas.map((c) => ({
    id: c.id,
    nome: c.name ?? c.id,
    moeda: c.currency ?? 'BRL',
    status: c.account_status ?? 0,
  }));
}

export async function paginas(graph: Graph, token: string): Promise<Pagina[]> {
  const lidas = await graph.lerTudo<{
    id: string;
    name?: string;
    instagram_business_account?: { id: string; username?: string };
    location?: { latitude?: number; longitude?: number; city?: string };
  }>('me/accounts', token, {
    fields: 'id,name,instagram_business_account{id,username},location',
    limit: 50,
  });
  return lidas.map((p) => ({
    id: p.id,
    nome: p.name ?? p.id,
    instagram:
      p.instagram_business_account === undefined
        ? undefined
        : {
            id: p.instagram_business_account.id,
            usuario: p.instagram_business_account.username ?? '',
          },
    local:
      p.location?.latitude === undefined || p.location.longitude === undefined
        ? undefined
        : {
            latitude: p.location.latitude,
            longitude: p.location.longitude,
            cidade: p.location.city,
          },
  }));
}

/** Os últimos posts — a lista numerada que o agente mostra ("1, 2 ou 3?"). */
export async function postsDoInstagram(
  graph: Graph,
  token: string,
  instagramId: string,
  limite = 6,
): Promise<PostDoInstagram[]> {
  const { data } = await graph.ler<{
    data?: {
      id: string;
      caption?: string;
      media_type?: string;
      media_url?: string;
      thumbnail_url?: string;
      permalink?: string;
      timestamp?: string;
    }[];
  }>(`${instagramId}/media`, token, {
    fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp',
    limit: limite,
  });
  return (data ?? []).map((m) => ({
    id: m.id,
    legenda: m.caption ?? '',
    tipo: m.media_type ?? 'IMAGE',
    imagem: m.thumbnail_url ?? m.media_url,
    link: m.permalink ?? '',
    publicadoEm: m.timestamp ?? '',
  }));
}

/** A chave de uma cidade para o público, quando a Página não tem endereço com coordenadas. */
export async function chaveDaCidade(
  graph: Graph,
  token: string,
  cidade: string,
): Promise<string | undefined> {
  const { data } = await graph.ler<{ data?: { key: string; country_code?: string }[] }>(
    'search',
    token,
    {
      type: 'adgeolocation',
      location_types: ['city'],
      q: cidade,
      limit: 5,
    },
  );
  return (data ?? []).find((c) => c.country_code === 'BR')?.key ?? data?.[0]?.key;
}

/**
 * A chave de um CEP na Meta — `BR:40000-000`, ou o que ela devolver.
 *
 * **O formato da chave é perguntado, nunca montado.** Os exemplos da
 * documentação são americanos (`US:94304`), e inventar `BR:` mais os oito
 * dígitos é o mesmo tipo de palpite que fez a Meta recusar duas campanhas por
 * raio em 20/10/2026. Então a busca devolve a chave e a gente usa a que veio.
 *
 * `country_code` filtra o Brasil porque CEP numérico colide com código postal
 * de outros países na busca por texto.
 */
export async function chaveDoCep(
  graph: Graph,
  token: string,
  cep: string,
): Promise<string | undefined> {
  const { data } = await graph.ler<{ data?: { key: string; country_code?: string }[] }>(
    'search',
    token,
    {
      type: 'adgeolocation',
      location_types: ['zip'],
      q: cep,
      country_code: 'BR',
      limit: 5,
    },
  );
  return (data ?? []).find((c) => c.country_code === 'BR')?.key ?? data?.[0]?.key;
}
