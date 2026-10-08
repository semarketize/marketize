import 'server-only';

import { senhaConfere } from '@marketize/auth';
import {
  buscarCredencialParaLogin,
  registrarAcertoDeSenha,
  registrarErroDeSenha,
  registrarRecusaDeLogin,
  MAXIMO_DE_TENTATIVAS,
  BLOQUEIO_EM_MINUTOS,
} from '@marketize/db';
import { banco } from './banco';
import { gravarSessao } from './sessao';

/**
 * Entrada do operador — T0.13.
 *
 * O cliente não tem senha; o operador tem, porque não há um número de WhatsApp
 * nosso para onde mandar link e ele entra de qualquer máquina (ADR-0014).
 *
 * **A resposta é a mesma para e-mail que não existe e para senha errada.**
 * Distinguir os dois transforma a tela num conferidor de quem trabalha aqui —
 * é a mesma enumeração que a entrada do cliente evita, e lá ela já apareceu
 * numa verificação.
 */

/**
 * Hash de mentira, com o custo de produção.
 *
 * Quando o e-mail não existe não há o que conferir, e devolver na hora conta,
 * pelo tempo de resposta, que aquele e-mail não é de ninguém — o mesmo
 * vazamento que a mensagem única acabou de fechar, pela porta do relógio.
 * Conferir contra isto gasta os mesmos ~400ms e sempre falha.
 */
const HASH_DE_ISCA =
  'pbkdf2$600000$gO1Ovj145b-sb2Jh3JpNyQ$2Sen85elu4NmgwVhitIwSZYG4v5U_9XChGPWNRTkoLQ';

export type EntradaDeOperador =
  | { ok: true; precisaTrocarSenha: boolean }
  | { ok: false; motivo: 'credencial_invalida' }
  | { ok: false; motivo: 'bloqueada'; minutos: number };

export async function entrarComSenha(email: string, senha: string): Promise<EntradaDeOperador> {
  const normalizado = email.trim().toLowerCase();

  if (normalizado === '' || senha === '') {
    return { ok: false, motivo: 'credencial_invalida' };
  }

  const credencial = await buscarCredencialParaLogin(banco(), normalizado);

  if (credencial === undefined) {
    // Gasta o mesmo tempo de uma conferência de verdade antes de recusar.
    await senhaConfere(senha, HASH_DE_ISCA);
    await registrarRecusaDeLogin(banco(), { motivo: 'email_desconhecido' });
    return { ok: false, motivo: 'credencial_invalida' };
  }

  const bloqueadaAte = credencial.bloqueadaAte;
  if (bloqueadaAte !== null && bloqueadaAte.getTime() > Date.now()) {
    await registrarRecusaDeLogin(banco(), {
      userId: credencial.userId,
      motivo: 'credencial_bloqueada',
    });
    const minutos = Math.max(1, Math.ceil((bloqueadaAte.getTime() - Date.now()) / 60_000));
    return { ok: false, motivo: 'bloqueada', minutos };
  }

  const confere = await senhaConfere(senha, credencial.senhaHash);

  if (!confere) {
    const depois = await registrarErroDeSenha(banco(), credencial.userId);
    await registrarRecusaDeLogin(banco(), {
      userId: credencial.userId,
      motivo: 'senha_incorreta',
    });

    if (depois.bloqueadaAte !== null && depois.bloqueadaAte.getTime() > Date.now()) {
      return { ok: false, motivo: 'bloqueada', minutos: BLOQUEIO_EM_MINUTOS };
    }
    // Quantas tentativas restam **não** é dito: seria contar para quem está
    // varrendo quanto ainda dá para tentar antes de trocar de origem.
    void MAXIMO_DE_TENTATIVAS;
    return { ok: false, motivo: 'credencial_invalida' };
  }

  await registrarAcertoDeSenha(banco(), {
    userId: credencial.userId,
    papel: credencial.papel,
  });
  await gravarSessao({ userId: credencial.userId, papel: credencial.papel });

  // Nulo é "nasceu no provisionamento e nunca foi trocada" — senha que passou
  // pelas mãos de quem provisionou não é segredo de quem usa.
  return { ok: true, precisaTrocarSenha: credencial.trocadaEm === null };
}
