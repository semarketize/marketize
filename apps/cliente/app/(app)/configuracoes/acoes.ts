'use server';

import { redirect } from 'next/navigation';
import { encerrarSessao } from '../../_dados/sessao';

/**
 * Sair de verdade — apaga o cookie da sessão.
 *
 * Server action porque é onde o Next permite escrever cookie. Depois do
 * `redirect`, o portão do layout de `(app)` faz o resto: sem sessão, qualquer
 * rota de lá manda a pessoa para `/entrar`.
 */
export async function sair(): Promise<void> {
  await encerrarSessao();
  redirect('/entrar');
}
