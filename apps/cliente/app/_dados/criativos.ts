import 'server-only';

import { CRIATIVOS, POSTS_DO_INSTAGRAM } from '@marketize/fixtures';
import type { Criativo, PostDoInstagram } from '@marketize/core/dominio';

/** O acervo do negócio. As três origens do ADR-0012 chegam todas aqui. */
export async function criativos(): Promise<Criativo[]> {
  return CRIATIVOS;
}

/** Só os aprovados. Oferecer um não aprovado é oferecer o que a plataforma recusa. */
export async function criativosAprovados(): Promise<Criativo[]> {
  return CRIATIVOS.filter((c) => c.aprovado);
}

/**
 * As publicações do Instagram da conta conectada (RF-53).
 *
 * Quando o backend chegar, isto é `GET /{ig-user-id}/media` — e é a mesma
 * chamada que o agente usa para resolver um link colado na conversa.
 */
export async function postsDoInstagram(): Promise<PostDoInstagram[]> {
  return POSTS_DO_INSTAGRAM;
}
