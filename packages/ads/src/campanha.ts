import type { Graph, Parametros } from './graph';

/**
 * Subir uma campanha na conta do cliente — ADR-0020 §6 e §7.
 *
 * A sequência vem do app antigo (`tool-meta-ads-launch`), reescrita com o que
 * faltava lá: o teto lido de volta, a retomada sem duplicar, e o criativo com
 * `instagram_user_id` e `page_id` — o `instagram_actor_id` que o app antigo
 * usava foi desativado pela Meta em 09/09/2025.
 *
 * **Os parâmetros de objetivo e de criativo são validados no primeiro teste
 * contra a conta real (T0.2).** A Meta muda esses nomes entre versões, e o que
 * está aqui segue a documentação de 2025–2026; o erro da Meta, quando vier,
 * chega legível em `ErroDaMeta.message`.
 */
export type Objetivo = 'mensagens' | 'alcance' | 'visitas_ao_perfil';

/** O que cada objetivo vira na Meta — num lugar só, para o teste real ajustar um mapa e não a lógica. */
export const OBJETIVOS: Record<
  Objetivo,
  { campanha: string; otimizacao: string; destino?: string; chamada?: object }
> = {
  mensagens: {
    campanha: 'OUTCOME_ENGAGEMENT',
    otimizacao: 'CONVERSATIONS',
    destino: 'WHATSAPP',
    chamada: { type: 'WHATSAPP_MESSAGE', value: { app_destination: 'WHATSAPP' } },
  },
  alcance: { campanha: 'OUTCOME_AWARENESS', otimizacao: 'REACH' },
  visitas_ao_perfil: {
    campanha: 'OUTCOME_TRAFFIC',
    otimizacao: 'VISIT_INSTAGRAM_PROFILE',
    destino: 'INSTAGRAM_PROFILE',
  },
};

export type Local =
  | { tipo: 'raio'; latitude: number; longitude: number; raioKm: number }
  | { tipo: 'cidade'; chave: string; raioKm: number };

export type Criativo =
  /** Um post que já está no Instagram: o anúncio herda curtidas e comentários (RF-54). */
  | { tipo: 'post'; postId: string }
  /** Uma foto mandada na conversa (RF-55), em base64. */
  | { tipo: 'imagem'; base64: string; texto: string };

export type EspecificacaoDaCampanha = {
  /** Com o prefixo `act_`. */
  contaId: string;
  paginaId: string;
  instagramId: string;
  nome: string;
  objetivo: Objetivo;
  /**
   * O teto: orçamento total da campanha, nos centavos da moeda da conta. É a
   * verba paga (ou a autorizada, na conta isenta) — ADR-0020, emenda, item 3.
   */
  verbaTotalEmCentavos: number;
  inicio: Date;
  termino: Date;
  idadeMinima: number;
  idadeMaxima: number;
  local: Local;
  criativo: Criativo;
};

/** O que já foi criado. Gravado depois de cada passo, para a retomada não duplicar. */
export type Progresso = {
  campanhaId?: string;
  conjuntoId?: string;
  imagemHash?: string;
  criativoId?: string;
  anuncioId?: string;
  ligada?: boolean;
};

export class TetoNaoConfere extends Error {
  override readonly name = 'TetoNaoConfere';
}

/**
 * Cria o que falta e liga — e pode ser chamada de novo com o mesmo progresso.
 *
 * Cada passo só roda se o id dele não estiver no progresso, e cada id novo é
 * gravado (`registrar`) **antes** do passo seguinte. Se o processo cair no
 * meio, a próxima chamada continua de onde parou em vez de criar uma segunda
 * campanha na conta do cliente.
 */
export async function subirCampanha(
  graph: Graph,
  token: string,
  espec: EspecificacaoDaCampanha,
  progresso: Progresso,
  registrar: (progresso: Progresso) => Promise<void>,
): Promise<Progresso> {
  const atual: Progresso = { ...progresso };
  const mapa = OBJETIVOS[espec.objetivo];

  const passo = async (mudanca: Progresso) => {
    Object.assign(atual, mudanca);
    await registrar({ ...atual });
  };

  if (atual.campanhaId === undefined) {
    const { id } = await graph.escrever<{ id: string }>(`${espec.contaId}/campaigns`, token, {
      name: espec.nome,
      objective: mapa.campanha,
      status: 'PAUSED',
      special_ad_categories: [],
      buying_type: 'AUCTION',
      bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
      lifetime_budget: espec.verbaTotalEmCentavos,
    });
    await passo({ campanhaId: id });
  }

  // O teto lido de volta (ADR-0009 §2): o que está gravado na Meta é o que
  // vale, não o que a gente pediu. Divergência para tudo antes de ligar.
  const lida = await graph.ler<{ lifetime_budget?: string }>(atual.campanhaId!, token, {
    fields: 'lifetime_budget',
  });
  if (Number(lida.lifetime_budget) !== espec.verbaTotalEmCentavos) {
    throw new TetoNaoConfere(
      `orçamento gravado ${String(lida.lifetime_budget)}, esperado ${String(espec.verbaTotalEmCentavos)}`,
    );
  }

  if (atual.conjuntoId === undefined) {
    const { id } = await graph.escrever<{ id: string }>(`${espec.contaId}/adsets`, token, {
      name: `${espec.nome} · público`,
      campaign_id: atual.campanhaId,
      status: 'PAUSED',
      billing_event: 'IMPRESSIONS',
      optimization_goal: mapa.otimizacao,
      destination_type: mapa.destino,
      promoted_object: mapa.destino === 'WHATSAPP' ? { page_id: espec.paginaId } : undefined,
      start_time: espec.inicio.toISOString(),
      end_time: espec.termino.toISOString(),
      targeting: publico(espec),
    });
    await passo({ conjuntoId: id });
  }

  if (espec.criativo.tipo === 'imagem' && atual.imagemHash === undefined) {
    const { images } = await graph.escrever<{ images: Record<string, { hash: string }> }>(
      `${espec.contaId}/adimages`,
      token,
      { bytes: espec.criativo.base64 },
    );
    const hash = Object.values(images)[0]?.hash;
    if (hash === undefined) throw new Error('a Meta não devolveu o hash da imagem');
    await passo({ imagemHash: hash });
  }

  if (atual.criativoId === undefined) {
    const { id } = await graph.escrever<{ id: string }>(
      `${espec.contaId}/adcreatives`,
      token,
      criativo(espec, atual.imagemHash),
    );
    await passo({ criativoId: id });
  }

  if (atual.anuncioId === undefined) {
    const { id } = await graph.escrever<{ id: string }>(`${espec.contaId}/ads`, token, {
      name: `${espec.nome} · anúncio`,
      adset_id: atual.conjuntoId,
      creative: { creative_id: atual.criativoId },
      status: 'PAUSED',
    });
    await passo({ anuncioId: id });
  }

  if (atual.ligada !== true) {
    // A Meta exige ligar os três níveis. Ligar de novo o que já está ligado
    // não faz mal — é o que torna esta etapa segura na retomada.
    for (const id of [atual.campanhaId, atual.conjuntoId, atual.anuncioId]) {
      await graph.escrever(id!, token, { status: 'ACTIVE' });
    }
    await passo({ ligada: true });
  }

  return atual;
}

export async function pausar(graph: Graph, token: string, campanhaId: string): Promise<void> {
  await graph.escrever(campanhaId, token, { status: 'PAUSED' });
}

/**
 * Liga de novo uma campanha pausada.
 *
 * Não muda orçamento nem data: o teto gravado na subida continua valendo, e a
 * Meta nunca gasta mais que ele. Retomar é voltar a gastar **o que já foi
 * pago**, nada além.
 */
export async function retomar(graph: Graph, token: string, campanhaId: string): Promise<void> {
  await graph.escrever(campanhaId, token, { status: 'ACTIVE' });
}

function publico(espec: EspecificacaoDaCampanha): Parametros[string] {
  const local =
    espec.local.tipo === 'raio'
      ? {
          custom_locations: [
            {
              latitude: espec.local.latitude,
              longitude: espec.local.longitude,
              radius: espec.local.raioKm,
              distance_unit: 'kilometer',
            },
          ],
        }
      : {
          cities: [
            { key: espec.local.chave, radius: espec.local.raioKm, distance_unit: 'kilometer' },
          ],
        };

  return {
    age_min: espec.idadeMinima,
    age_max: espec.idadeMaxima,
    geo_locations: local,
    // Público fixo no que o agente propôs e o cliente confirmou: sem expansão
    // automática da Meta, que trocaria a idade e a região confirmadas.
    targeting_automation: { advantage_audience: 0 },
  };
}

function criativo(espec: EspecificacaoDaCampanha, imagemHash: string | undefined): Parametros {
  const chamada = OBJETIVOS[espec.objetivo].chamada;

  if (espec.criativo.tipo === 'post') {
    return {
      name: `${espec.nome} · criativo`,
      object_id: espec.paginaId,
      instagram_user_id: espec.instagramId,
      source_instagram_media_id: espec.criativo.postId,
      call_to_action: chamada,
    };
  }

  return {
    name: `${espec.nome} · criativo`,
    object_story_spec: {
      page_id: espec.paginaId,
      instagram_user_id: espec.instagramId,
      link_data: {
        image_hash: imagemHash,
        message: espec.criativo.texto,
        link:
          chamada === undefined
            ? `https://www.facebook.com/${espec.paginaId}`
            : 'https://api.whatsapp.com/send',
        ...(chamada === undefined ? {} : { call_to_action: chamada }),
      },
    },
  };
}
