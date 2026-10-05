import 'server-only';

import { quemE } from '@marketize/db';
import { banco } from './banco';
import { gravarSessao } from './sessao';

/**
 * Entrar sem link, **só em desenvolvimento**.
 *
 * Existe porque o caminho de verdade não serve para desenvolver. O link é de
 * uso único e vive 15 minutos: quem está mexendo nas telas precisa dele de
 * novo a cada banco recriado, a cada cookie limpo, a cada navegador diferente
 * — e cada uma dessas vezes é copiar uma linha do terminal antes de conseguir
 * ver a tela em que se está trabalhando.
 *
 * **É uma porta sem credencial, e por isso tem trancas em série.** A primeira
 * esconde o botão; as outras fecham a porta, porque esconder o botão não fecha
 * nada — uma server action é um endpoint, e quem souber o nome a chama direto.
 *
 * | Tranca | O que ela impede |
 * |---|---|
 * | `NODE_ENV !== 'production'` | O caminho inteiro, no build de produção |
 * | Banco em `localhost` | Um ambiente mal configurado apontado para outro banco |
 * | Telefone fixo do seed | Entrar como alguém que não seja o cliente fictício |
 * | Falha fechado | Banco sem seed não vira sessão inventada |
 *
 * A segunda é a que importa de verdade: `NODE_ENV` é fácil de errar num
 * staging mal configurado, e o endereço do banco não mente sobre qual banco é.
 *
 * **Isto continua existindo no build de produção.** O Next não remove import
 * estático por condição de runtime, e uma server action vira endpoint com id
 * próprio — medido depois de `next build`. Esconder o botão não apaga a
 * action; o que a fecha são as trancas aqui, e elas foram verificadas nos três
 * casos: produção com banco remoto recusa, desenvolvimento com banco remoto
 * recusa, e só desenvolvimento com banco local libera.
 */

export class EntradaDeDesenvolvimentoFechada extends Error {
  override readonly name = 'EntradaDeDesenvolvimentoFechada';
}

/**
 * O número que `scripts/dev-completo.mjs` semeia.
 *
 * Fixo, e não "o primeiro cliente do banco": com um parâmetro vindo da tela,
 * ou mesmo com um `order by` qualquer, isto viraria um jeito de entrar como
 * outra pessoa, e a tranca de ambiente seria a única coisa entre isso e um
 * incidente. Aqui existe um caminho só, e ele leva a um usuário fictício.
 */
const TELEFONE_DO_SEED = '+5531999998888';

/** As duas primeiras trancas, juntas, para a tela e a ação lerem o mesmo. */
export function entradaDeDesenvolvimentoLiberada(): boolean {
  if (process.env.NODE_ENV === 'production') return false;

  const url = process.env['DATABASE_URL'] ?? '';
  return url.includes('localhost') || url.includes('127.0.0.1');
}

/** Cria a sessão do cliente semeado. Lança se qualquer tranca recusar. */
export async function entrarEmDesenvolvimento(): Promise<void> {
  if (!entradaDeDesenvolvimentoLiberada()) throw new EntradaDeDesenvolvimentoFechada();

  const quem = await quemE(banco(), TELEFONE_DO_SEED);

  // Falha fechado: banco sem seed não vira sessão inventada. Quem vir este
  // erro precisa de `pnpm dev:completo --limpar`, que semeia.
  if (quem.situacao !== 'cliente') throw new EntradaDeDesenvolvimentoFechada();

  const conta = quem.contas[0];
  if (conta === undefined) throw new EntradaDeDesenvolvimentoFechada();

  await gravarSessao({ userId: quem.userId, accountId: conta, papel: 'cliente' });
}
