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
import type { Graph, Parametros } from './graph';
import { nomeDoNivel, nomeNaMeta } from './nomenclatura';
import { OBJETIVOS, type Objetivo } from './objetivos';

export { OBJETIVOS, type Objetivo } from './objetivos';

export type Local =
  /** Um ponto exato: o endereço da Página, que a Meta já devolveu geocodificado. */
  | { tipo: 'raio'; latitude: number; longitude: number; raioKm: number }
  /**
   * Um endereço escrito, que a Meta geocodifica — "Centro, Feira de Santana".
   *
   * É por aqui que entra o que o cliente contou no briefing, e é o que permite
   * raio de bairro sem depender de a Página dele ter endereço cadastrado. Vale
   * o mesmo piso de 1 km do ponto exato.
   */
  | { tipo: 'endereco'; endereco: string; raioKm: number }
  /** A cidade inteira, por chave da Meta. É o último recurso: o piso aqui é 17 km. */
  | { tipo: 'cidade'; chave: string; raioKm: number };

/**
 * O raio em volta de uma **cidade** começa em 17 km na Meta.
 *
 * Os dois jeitos de mirar um lugar têm limites diferentes, e a documentação os
 * põe em parágrafos separados: `custom_locations` (um ponto de latitude e
 * longitude) aceita **1 a 80 km**; `cities` (a chave de uma cidade) aceita
 * **17 a 80 km** — 10 a 50 milhas.
 *
 * Isto custou duas campanhas recusadas em 20/10/2026, com a mensagem "o raio
 * geográfico selecionado por você não está dentro dos limites especificados".
 * As campanhas anteriores tinham passado porque a Página do cliente tinha
 * endereço, e endereço vira `custom_locations`, onde 5 km é válido. Uma Página
 * sem endereço cai na cidade, e o mesmo 5 km passa a ser ilegal.
 *
 * **O piso é aplicado aqui, no único lugar que monta o público**, para nenhum
 * caminho novo repetir a recusa. Quem monta a proposta aplica o mesmo piso
 * antes, para o texto que a pessoa confirma dizer o raio verdadeiro.
 */
export const RAIO_MINIMO_DA_CIDADE_KM = 17;

/** O raio que a Meta aceita para este jeito de mirar o lugar. */
export function raioValido(local: Local): number {
  return local.tipo === 'cidade' ? Math.max(local.raioKm, RAIO_MINIMO_DA_CIDADE_KM) : local.raioKm;
}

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
  /**
   * Sobre o que é a campanha, nas palavras do cliente ("bolo de pote").
   *
   * **Não é o nome que vai para a Meta.** O nome lá é montado por
   * `nomeNaMeta`, aqui dentro, com a marca `MKTZE`, o objetivo, o destino e o
   * período — e é montado aqui exatamente para não haver caminho que suba uma
   * campanha sem a marca.
   */
  assunto: string;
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
  const nome = nomeNaMeta(espec);

  const passo = async (mudanca: Progresso) => {
    Object.assign(atual, mudanca);
    await registrar({ ...atual });
  };

  if (atual.campanhaId === undefined) {
    const { id } = await graph.escrever<{ id: string }>(`${espec.contaId}/campaigns`, token, {
      name: nome,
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
      name: nomeDoNivel(nome, 'público'),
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
      criativo(espec, nome, atual.imagemHash),
    );
    await passo({ criativoId: id });
  }

  if (atual.anuncioId === undefined) {
    const { id } = await graph.escrever<{ id: string }>(`${espec.contaId}/ads`, token, {
      name: nomeDoNivel(nome, 'anúncio'),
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

/**
 * Apaga uma campanha — só a que nunca chegou a ligar.
 *
 * **Existe porque toda subida que falha no meio deixava lixo na conta do
 * cliente.** A campanha é o primeiro passo, e o conjunto ou o criativo podem
 * ser recusados depois dela: o que sobrava era uma campanha pausada, vazia, no
 * Gerenciador de quem nem soube que ela nasceu. Duas tentativas, duas
 * campanhas. Nada gastava — tudo nasce `PAUSED` —, mas "nada foi alterado na
 * sua conta" é o que a gente promete quando falha, e sujeira é alteração.
 *
 * Quem chama confere que nada foi ligado. Melhor-esforço: apagar o lixo nunca
 * vale derrubar o aviso da falha.
 */
export async function apagarCampanha(
  graph: Graph,
  token: string,
  campanhaId: string,
): Promise<void> {
  await graph.apagar(campanhaId, token);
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
  const local = geoDe(espec.local);

  return {
    age_min: espec.idadeMinima,
    age_max: espec.idadeMaxima,
    geo_locations: local,
    // Público fixo no que o agente propôs e o cliente confirmou: sem expansão
    // automática da Meta, que trocaria a idade e a região confirmadas.
    targeting_automation: { advantage_audience: 0 },
  };
}

function geoDe(local: Local): object {
  if (local.tipo === 'raio') {
    return {
      custom_locations: [
        {
          latitude: local.latitude,
          longitude: local.longitude,
          radius: local.raioKm,
          distance_unit: 'kilometer',
        },
      ],
    };
  }
  if (local.tipo === 'endereco') {
    return {
      custom_locations: [
        { address_string: local.endereco, radius: local.raioKm, distance_unit: 'kilometer' },
      ],
    };
  }
  return {
    cities: [{ key: local.chave, radius: raioValido(local), distance_unit: 'kilometer' }],
  };
}

function criativo(
  espec: EspecificacaoDaCampanha,
  nome: string,
  imagemHash: string | undefined,
): Parametros {
  const chamada = OBJETIVOS[espec.objetivo].chamada;

  if (espec.criativo.tipo === 'post') {
    return {
      name: nomeDoNivel(nome, 'criativo'),
      object_id: espec.paginaId,
      instagram_user_id: espec.instagramId,
      source_instagram_media_id: espec.criativo.postId,
      call_to_action: chamada,
    };
  }

  return {
    name: nomeDoNivel(nome, 'criativo'),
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
