import 'server-only';

import { criarBanco, criarConexao, type Banco } from '@marketize/db';

/**
 * A conexão da página de captação.
 *
 * **A credencial aqui não é a dos apps.** O `DATABASE_URL` deste site aponta
 * para `marketize_captura_app`, que é membro de um papel só e cujo único
 * privilégio é executar `registrar_lead` (migration 0012). Os três apps
 * conectam como `marketize_app`, que tem os três papéis e troca entre eles —
 * usar aquela credencial aqui faria de um servidor público a porta para a
 * carteira inteira.
 *
 * `undefined` quando a variável não está no ambiente, e isso é de propósito:
 * a página continua funcionando, gravando no arquivo de segurança, em vez de
 * recusar o lead de quem está na feira. Quem precisa saber lê o log.
 */
const chave = Symbol.for('marketize.finc.banco');

type ComCache = typeof globalThis & { [chave]?: Banco | null };

export function banco(): Banco | undefined {
  const global = globalThis as ComCache;

  if (global[chave] === undefined) {
    try {
      global[chave] = criarBanco(criarConexao());
    } catch (erro) {
      console.error(
        '[finc] sem conexão com o banco; os leads vão para o arquivo de segurança. ' +
          'Confira DATABASE_URL neste site.',
        erro,
      );
      // `null` e não `undefined`: a diferença é "já tentei e não deu" contra
      // "ainda não tentei", e sem ela cada lead tentaria criar a conexão de
      // novo e encheria o log com o mesmo erro.
      global[chave] = null;
    }
  }

  return global[chave] ?? undefined;
}
