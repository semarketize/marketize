import { eq } from 'drizzle-orm';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres.js';
import type { Banco } from './client.js';
import { comContexto } from './contexto.js';
import { accounts, users, type Account, type Usuario } from './schema/index.js';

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
    const linhas = await tx.select().from(users).where(eq(users.accountId, accountId));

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
