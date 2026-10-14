import 'server-only';

import { timingSafeEqual } from 'node:crypto';
import { auditoriaEm, comContexto, quemE } from '@marketize/db';
import { banco } from './banco';
import { gravarSessao } from './sessao';

/**
 * Entrar como o revisor da Meta — a porta temporária da B11.
 *
 * Existe porque o login de verdade não serve para quem analisa o app: o
 * código do ADR-0015 vive 15 minutos, e a própria Meta diz que a revisão pode
 * levar semanas (confirmado na documentação deles). Um código que vence antes
 * de o revisor abrir o formulário é rejeição garantida por "não consegui
 * entrar" — o motivo mais comum e mais evitável de recusa.
 *
 * **Duas trancas independentes, e as duas têm de existir.** `REVISOR_TOKEN` é
 * o segredo que viaja na URL; `REVISOR_TELEFONE` é de quem é a conta que essa
 * URL abre. Pedi-las separadas é o que impede uma delas sozinha abrir
 * qualquer coisa — e é a mesma razão pela qual o selo da sessão e o cookie têm
 * nomes diferentes entre cliente e gestor.
 *
 * **Sem prazo, de propósito.** O pedido da Meta para `accesscode-web-1` é
 * explícito: o acesso deve continuar válido por um ano depois do envio. Por
 * isso esta porta não usa `links_magicos` nem o código de seis dígitos — os
 * dois existem para expirar, e aqui a exigência é o oposto.
 *
 * **Desligar depois da aprovação é apagar as duas variáveis.** Sem elas, a
 * função falha fechada antes de tocar no banco — não há porta residual, só
 * código que para de fazer nada.
 */

export class RevisorDesligado extends Error {
  override readonly name = 'RevisorDesligado';
}

/** As duas variáveis, juntas, para a rota e esta função lerem o mesmo estado. */
export function entradaDoRevisorLigada(): boolean {
  const token = process.env['REVISOR_TOKEN'] ?? '';
  const telefone = process.env['REVISOR_TELEFONE'] ?? '';
  return token !== '' && telefone !== '';
}

/**
 * Compara o token em **tempo constante**. Mesma razão de toda comparação de
 * credencial neste projeto (ADR-0015 §3): `===` vaza, pelo tempo de resposta,
 * quantos bytes iniciais coincidiram.
 */
function tokenConfere(informado: string): boolean {
  const esperado = process.env['REVISOR_TOKEN'] ?? '';
  if (esperado === '') return false;

  const a = Buffer.from(informado);
  const b = Buffer.from(esperado);
  // `timingSafeEqual` estoura quando os tamanhos diferem — o estouro em si já
  // seria o vazamento que a comparação em tempo constante existe para evitar.
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}

/**
 * Abre a sessão da conta semeada por `semear-revisor-meta.ts`, se o token
 * confere. Lança se a porta estiver desligada, se o token não bater, ou se a
 * conta não existir — nunca inventa sessão.
 */
export async function entrarComoRevisorMeta(tokenInformado: string): Promise<void> {
  if (!entradaDoRevisorLigada()) throw new RevisorDesligado();
  if (!tokenConfere(tokenInformado)) throw new RevisorDesligado();

  const telefone = process.env['REVISOR_TELEFONE'] ?? '';
  const quem = await quemE(banco(), telefone);

  // Falha fechado: sem a conta semeada, isto não inventa uma sessão. Rode
  // `pnpm --filter @marketize/db semear-revisor-meta` primeiro.
  if (quem.situacao !== 'cliente') throw new RevisorDesligado();

  const conta = quem.contas[0];
  if (conta === undefined) throw new RevisorDesligado();

  await gravarSessao({ userId: quem.userId, accountId: conta, papel: 'cliente' });

  // Visível no mesmo lugar que qualquer outro início de sessão — é o que
  // permite notar, depois da aprovação, se a porta seguiu sendo usada.
  await comContexto(
    banco(),
    { papel: 'sistema', motivo: 'entrada do revisor da Meta' },
    async (tx) => {
      await auditoriaEm(tx).registrar({
        ator: { tipo: 'sistema', origem: 'revisor-meta' },
        acao: 'sessao.iniciada',
        alvo: { tipo: 'sessao', id: quem.userId },
        accountId: conta,
      });
    },
  );
}
