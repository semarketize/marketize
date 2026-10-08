import 'server-only';

import { hashDeSenha, MINIMO_DE_CARACTERES, senhaConfere } from '@marketize/auth';
import { senhaHashDoOperador, trocarSenhaDeOperador } from '@marketize/db';
import { banco } from './banco';
import { abrirSessao } from './sessao';

export type ResultadoDaTroca =
  | { ok: true }
  | {
      ok: false;
      motivo: 'sem_sessao' | 'senha_atual_errada' | 'curta' | 'diferentes' | 'igual';
    };

/**
 * Troca a senha de quem está logado — e só dele.
 *
 * O `userId` vem da sessão, nunca do formulário: com ele no corpo da
 * requisição, qualquer operador trocaria a senha de outro. E a senha atual é
 * conferida antes, porque a sessão prova que alguém entrou, não que é quem
 * entrou — um computador deixado aberto não pode virar uma conta tomada.
 */
export async function trocarMinhaSenha({
  atual,
  nova,
  confirmacao,
}: {
  atual: string;
  nova: string;
  confirmacao: string;
}): Promise<ResultadoDaTroca> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return { ok: false, motivo: 'sem_sessao' };

  if (nova.length < MINIMO_DE_CARACTERES) return { ok: false, motivo: 'curta' };
  if (nova !== confirmacao) return { ok: false, motivo: 'diferentes' };
  if (nova === atual) return { ok: false, motivo: 'igual' };

  const armazenado = await senhaHashDoOperador(banco(), sessao.userId);
  if (armazenado === undefined || !(await senhaConfere(atual, armazenado))) {
    return { ok: false, motivo: 'senha_atual_errada' };
  }

  await trocarSenhaDeOperador(banco(), {
    userId: sessao.userId,
    senhaHash: await hashDeSenha(nova),
  });
  return { ok: true };
}
