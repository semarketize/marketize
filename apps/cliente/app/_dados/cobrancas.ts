import 'server-only';

import { COBRANCAS, FEE } from '@marketize/fixtures';

export async function cobrancas(): Promise<typeof COBRANCAS> {
  return COBRANCAS;
}

/**
 * A memória de cálculo da taxa do ciclo.
 *
 * O número vem do cálculo em `packages/core/src/taxa/`, que é o contrato de
 * dinheiro do produto — aqui só se busca o estado do ciclo que alimenta ele.
 */
export async function memoriaDaTaxa(): Promise<typeof FEE> {
  return FEE;
}
