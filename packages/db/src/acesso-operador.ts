import { eq } from 'drizzle-orm';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto } from './contexto';
import { accounts, users, usuariosContas, type Account, type Usuario } from './schema/index';

/**
 * Todo acesso de operador a dado de cliente passa por aqui.
 *
 * O ponto do módulo não é conveniência: é que a leitura e o registro em
 * audit_log acontecem na mesma transação. Um operador não consegue ler sem
 * deixar rastro porque não existe função exportada que faça só a leitura —
 * e se a inserção na auditoria falhar, a transação inteira volta atrás.
 *
 * Critério de aceite da Fase 0: "Operador acessa qualquer conta, e todo
 * acesso grava em audit_log".
 */

export type Operador = { id: string; papel: 'operador' | 'admin' };

/**
 * A segunda camada do portão de `admin`.
 *
 * O motor de autonomia (`@marketize/core/autonomia`) já decide quem pode o
 * quê, e esta função **repete a conferência dentro do banco** — dinheiro e
 * irreversível não dependem de o chamador ter lembrado de perguntar ao motor.
 * A assimetria entre as duas camadas foi um achado de segurança; não a
 * reintroduza.
 *
 * Mora aqui, ao lado de `Operador`, e não dentro de um módulo: era privada de
 * `intervencao.ts`, e o segundo módulo que precisasse dela copiaria as três
 * linhas. Duas cópias de um portão de segurança é como uma delas fica para
 * trás.
 */
export function exigirAdmin(operador: Operador, oQue: string): void {
  if (operador.papel !== 'admin') {
    throw new Error(`${oQue} exige papel de administrador`);
  }
}

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}

export async function lerConta(
  banco: Banco,
  operador: Operador,
  accountId: string,
): Promise<Account | undefined> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx.select().from(accounts).where(eq(accounts.id, accountId)).limit(1);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.leu_conta',
      alvo: { tipo: 'account', id: accountId },
      accountId,
      // `encontrada` distingue leitura de conta inexistente de varredura de
      // ids, que é o que uma enumeração pareceria no log.
      metadata: { encontrada: linhas.length > 0 },
    });

    return linhas[0];
  });
}

export async function listarContas(banco: Banco, operador: Operador): Promise<Account[]> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx.select().from(accounts);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.listou_contas',
      alvo: { tipo: 'account', id: 'todas' },
      metadata: { quantidade: linhas.length },
    });

    return linhas;
  });
}

export async function lerUsuariosDaConta(
  banco: Banco,
  operador: Operador,
  accountId: string,
): Promise<Usuario[]> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    // Junção, e não coluna: desde a migration 0002 o vínculo entre usuário e
    // negócio mora em `usuarios_contas`, porque um usuário pode ter vários
    // (ADR-0014 §5).
    const linhas = await tx
      .select({ users })
      .from(users)
      .innerJoin(usuariosContas, eq(usuariosContas.userId, users.id))
      .where(eq(usuariosContas.accountId, accountId))
      .then((resultado) => resultado.map((linha) => linha.users));

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.leu_usuarios_da_conta',
      alvo: { tipo: 'account', id: accountId },
      accountId,
      metadata: { quantidade: linhas.length },
    });

    return linhas;
  });
}
