import 'server-only';

import { CONTA_DEMO, MARCA, OFERTAS, PERFIL_DEMO } from '@marketize/fixtures';
import type { Conta, Marca, Oferta, Perfil } from '@marketize/core/dominio';

/** A conta em que a pessoa está agindo. */
export async function conta(): Promise<Conta> {
  return CONTA_DEMO;
}

/** Quem está usando — nome, telefone, avatar. */
export async function perfil(): Promise<Perfil> {
  return PERFIL_DEMO;
}

/** Logo, cores e tom de voz: o que os agentes leem antes de propor anúncio. */
export async function marca(): Promise<Marca> {
  return MARCA;
}

/** O que o negócio vende. */
export async function ofertas(): Promise<Oferta[]> {
  return OFERTAS;
}
