import 'server-only';

import { NOTIFICACOES } from '@marketize/fixtures';
import type { Notificacao } from '@marketize/core/dominio';

export async function notificacoes(): Promise<Notificacao[]> {
  return NOTIFICACOES;
}
