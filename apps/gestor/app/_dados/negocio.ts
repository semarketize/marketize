import 'server-only';

import { MARCA, OFERTAS } from '@marketize/fixtures';
import type { Marca, Oferta } from '@marketize/core/dominio';

/**
 * O contexto que os agentes leem antes de propor qualquer coisa.
 *
 * `undefined` é um desfecho real e não um acidente: conta recém-criada ainda
 * não respondeu as 8 perguntas, e é exatamente isso que o operador precisa ver
 * ao abrir a tela — "esta conta não tem contexto" é informação, não falha.
 */
export async function marcaDaConta(contaId: string): Promise<Marca | undefined> {
  return MARCA.contaId === contaId ? MARCA : undefined;
}

export async function ofertasDaConta(contaId: string): Promise<Oferta[]> {
  return OFERTAS.filter((o) => o.contaId === contaId);
}
