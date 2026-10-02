/**
 * O aperto de mão que a Meta faz uma vez, ao cadastrar o webhook: ela chama
 * com `GET` e espera o desafio de volta, em texto puro.
 *
 * Devolve `undefined` quando a chamada não é uma verificação válida — quem
 * chama responde 403. Nunca devolver o desafio sem conferir o token: isso
 * deixaria qualquer um apontar um webhook para cá.
 */
export function responderVerificacao({
  parametros,
  verifyToken,
}: {
  parametros: URLSearchParams;
  verifyToken: string;
}): string | undefined {
  const modo = parametros.get('hub.mode');
  const token = parametros.get('hub.verify_token');
  const desafio = parametros.get('hub.challenge');

  if (modo !== 'subscribe') return undefined;
  if (token !== verifyToken) return undefined;
  if (desafio === null || desafio === '') return undefined;

  return desafio;
}
