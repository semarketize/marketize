import { and, eq, sql } from 'drizzle-orm';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto } from './contexto';
import type { Operador } from './acesso-operador';
import { contatos, excecoes, numerosBloqueados } from './schema/index';

/**
 * Os números que o agente ignora (migration 0014).
 *
 * **A lista é nossa porque a da Meta só aceita o que acabou de acontecer.** A
 * Block Users API recusa (131047) quem não escreveu nas últimas 24 horas — os
 * três robôs de outubro/2026 foram recusados assim. Então o número entra
 * aqui, e o worker pede o bloqueio à Meta no instante em que ele escreve: é a
 * única hora em que a regra deixa passar.
 *
 * O sistema conta e anota; quem põe número na lista é gente. A migration
 * recusa `insert` e `delete` ao `sistema` — um laço de código que bloqueasse
 * sozinho seria um jeito novo de perder cliente de verdade.
 */

export type BloqueioDoNumero = {
  telefone: string;
  /** Quando a Meta aceitou. Nulo enquanto o bloqueio vale só do nosso lado. */
  naMetaEm: Date | null;
  tentativas: number;
};

/**
 * O bloqueio do número, se houver — contando esta tentativa.
 *
 * Uma escrita só, com `returning`: ler para decidir e depois contar seriam
 * duas viagens ao banco na frente de toda mensagem, e quase todo número não
 * está na lista.
 */
export async function tentativaDeNumeroBloqueado(
  banco: Banco,
  telefone: string,
): Promise<BloqueioDoNumero | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'conferir número bloqueado' },
    async (tx) => {
      const [linha] = await tx
        .update(numerosBloqueados)
        .set({
          tentativas: sql`${numerosBloqueados.tentativas} + 1`,
          ultimaTentativaEm: sql`now()`,
        })
        .where(eq(numerosBloqueados.telefone, telefone))
        .returning({
          telefone: numerosBloqueados.telefone,
          naMetaEm: numerosBloqueados.naMetaEm,
          tentativas: numerosBloqueados.tentativas,
        });
      return linha;
    },
  );
}

export type BloqueioNaMeta = { tipo: 'aceito' } | { tipo: 'recusado'; motivo: string };

/** O que a Meta respondeu ao pedido de bloqueio. A recusa fica para quem for ler o painel. */
export async function anotarBloqueioNaMeta(
  banco: Banco,
  telefone: string,
  resultado: BloqueioNaMeta,
): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'anotar bloqueio na Meta' }, async (tx) => {
    await tx
      .update(numerosBloqueados)
      .set(
        resultado.tipo === 'aceito'
          ? { naMetaEm: sql`now()`, metaRecusou: null }
          : { metaRecusou: resultado.motivo },
      )
      .where(eq(numerosBloqueados.telefone, telefone));
  });
}

/**
 * Bloqueia o número de uma exceção de suspeito de robô, e fecha a exceção.
 *
 * **O número sai da exceção, nunca de quem chama.** O botão só existe no
 * cartão de suspeito de robô, mas a regra mora aqui: um pedido com o id de
 * outra exceção — a de quem pediu para falar com alguém, digamos — devolve
 * `undefined` e não bloqueia ninguém.
 *
 * Uma transação: o número na lista, a exceção resolvida com o motivo como
 * devolutiva, e as duas linhas na trilha. Exceção já fechada também devolve
 * `undefined` — é o outro operador que chegou primeiro.
 */
export async function bloquearNumeroDaExcecao(
  banco: Banco,
  operador: Operador,
  { excecaoId, motivo }: { excecaoId: string; motivo: string },
): Promise<{ telefone: string } | undefined> {
  const devolutiva = motivo.trim();
  if (devolutiva === '') throw new Error('bloquear um número exige motivo escrito');

  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const [fechada] = await tx
      .update(excecoes)
      .set({ estado: 'resolvida', devolutiva, resolvidaEm: new Date(), resolvidaPor: operador.id })
      .where(
        and(
          eq(excecoes.id, excecaoId),
          eq(excecoes.estado, 'aberta'),
          eq(excecoes.tipo, 'suspeito_de_robo'),
        ),
      )
      .returning({ id: excecoes.id, contatoId: excecoes.contatoId, accountId: excecoes.accountId });
    if (fechada?.contatoId === undefined || fechada.contatoId === null) return undefined;

    const [contato] = await tx
      .select({ telefone: contatos.telefone })
      .from(contatos)
      .where(eq(contatos.id, fechada.contatoId))
      .limit(1);
    if (contato === undefined) return undefined;

    await tx
      .insert(numerosBloqueados)
      .values({ telefone: contato.telefone, motivo: devolutiva, bloqueadoPor: operador.id })
      .onConflictDoNothing();

    const ator = { tipo: 'operador', id: operador.id, papel: operador.papel } as const;
    const daConta = fechada.accountId === null ? {} : { accountId: fechada.accountId };
    await auditoriaEm(tx).registrar({
      ator,
      acao: 'operador.resolveu_excecao',
      alvo: { tipo: 'excecao', id: fechada.id },
      ...daConta,
      metadata: { tipo: 'suspeito_de_robo', devolutiva },
    });
    await auditoriaEm(tx).registrar({
      ator,
      acao: 'operador.bloqueou_numero',
      alvo: { tipo: 'contato', id: fechada.contatoId },
      ...daConta,
      metadata: { telefone: contato.telefone, motivo: devolutiva },
    });

    return { telefone: contato.telefone };
  });
}
