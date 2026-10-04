import 'server-only';

import { OPERADORES } from '@marketize/fixtures';
import type { Operador } from '@marketize/core/dominio';

/** Quem da Marketize tem acesso, e com qual papel. */
export async function operadores(): Promise<Operador[]> {
  return OPERADORES;
}
