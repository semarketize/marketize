import { and, desc, eq, gte, isNotNull, lte, sql } from 'drizzle-orm';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto } from './contexto';
import type { Operador } from './acesso-operador';
import { auditLog, users } from './schema/index';

/**
 * A leitura do `audit_log` — a trilha como a tela de auditoria precisa dela.
 *
 * O escritor mora em `audit/auditoria-em-postgres.ts` e recebe a transação,
 * porque gravar tem de ser atômico com o acesso que ele audita. Ler é outro
 * problema: é o operador perguntando "quem mexeu nisto", e por isso esta
 * função recebe o operador, filtra, e **grava a própria leitura**.
 *
 * **A trilha nunca é filtrada por quem olha.** Não há parâmetro para "esconder
 * as minhas" e não deve haver: um operador que não visse as próprias ações
 * teria onde esconder uma. O filtro por ator existe para a investigação
 * ("o que a Ana fez na terça"), e qualquer operador pode apontá-lo para
 * qualquer um, inclusive para si.
 */

export type PapelNaTrilha = 'cliente' | 'operador' | 'admin';

export type LinhaDaTrilha = {
  id: string;
  acao: string;
  /** `account:uuid`, `excecao:uuid`, `plataforma:global` — o formato estável de busca. */
  alvo: string;
  ocorridoEm: Date;
  accountId: string | null;
  /** Nulo quando não houve pessoa: o worker abrindo exceção, o prazo devolvendo conversa. */
  atorId: string | null;
  atorPapel: PapelNaTrilha | null;
  /**
   * O nome de quem agiu, do `users` da época.
   *
   * `leftJoin` e não `innerJoin`: `actor_id` é nulo para sistema, e **não tem
   * chave estrangeira** por desenho (migration 0001) — ação de um usuário
   * excluído por direito do titular continua na trilha sem a linha de
   * `users`. Com junção interna essas duas famílias de evento sumiriam da
   * tela, que é o oposto do que uma trilha existe para fazer.
   */
  atorNome: string | null;
  atorEmail: string | null;
  metadata: Record<string, unknown>;
};

export type FiltroDaTrilha = {
  accountId?: string | undefined;
  atorId?: string | undefined;
  desde?: Date | undefined;
  ate?: Date | undefined;
  limite?: number;
};

/**
 * Duzentas, e o limite não é enfeite.
 *
 * A trilha é a única tabela do produto que só cresce — nada a apaga, por
 * desenho. Uma tela sem teto é uma tela que funciona no primeiro mês e
 * expira no sexto, e o período é o controle que a pessoa tem para ir mais
 * fundo sem trazer tudo.
 */
const LIMITE_PADRAO = 200;

export async function trilhaDeAuditoria(
  banco: Banco,
  operador: Operador,
  filtro: FiltroDaTrilha = {},
): Promise<LinhaDaTrilha[]> {
  const limite = filtro.limite ?? LIMITE_PADRAO;

  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx
      .select({
        id: auditLog.id,
        acao: auditLog.action,
        alvo: auditLog.target,
        ocorridoEm: auditLog.ocorridoEm,
        accountId: auditLog.accountId,
        atorId: auditLog.actorId,
        atorPapel: auditLog.actorPapel,
        atorNome: users.nome,
        atorEmail: users.email,
        metadata: auditLog.metadata,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.actorId))
      .where(condicoes(filtro))
      .orderBy(desc(auditLog.ocorridoEm), desc(auditLog.id))
      .limit(limite);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.leu_trilha',
      // O alvo é a conta quando a leitura foi de uma conta, e a plataforma
      // quando foi da carteira inteira. É a diferença entre "foi ver o
      // histórico da Padaria Souza" e "varreu a trilha toda".
      alvo:
        filtro.accountId === undefined
          ? { tipo: 'plataforma', id: 'global' }
          : { tipo: 'account', id: filtro.accountId },
      ...(filtro.accountId === undefined ? {} : { accountId: filtro.accountId }),
      metadata: {
        quantidade: linhas.length,
        ...(filtro.atorId === undefined ? {} : { ator: filtro.atorId }),
        ...(filtro.desde === undefined ? {} : { desde: filtro.desde.toISOString() }),
        ...(filtro.ate === undefined ? {} : { ate: filtro.ate.toISOString() }),
      },
    });

    return linhas.map((linha) => ({
      ...linha,
      metadata: (linha.metadata ?? {}) as Record<string, unknown>,
    }));
  });
}

/**
 * As condições do filtro, montadas com operadores do Drizzle.
 *
 * **`sql` cru com parâmetro `Date` não liga pelo driver** — o `tsc` não vê e o
 * erro só aparece em tempo de execução. `gte` e `lte` ligam.
 */
function condicoes(filtro: FiltroDaTrilha) {
  const partes = [
    filtro.accountId === undefined ? undefined : eq(auditLog.accountId, filtro.accountId),
    filtro.atorId === undefined ? undefined : eq(auditLog.actorId, filtro.atorId),
    filtro.desde === undefined ? undefined : gte(auditLog.ocorridoEm, filtro.desde),
    filtro.ate === undefined ? undefined : lte(auditLog.ocorridoEm, filtro.ate),
  ].filter((parte) => parte !== undefined);

  return partes.length === 0 ? undefined : and(...partes);
}

export type AtorNaTrilha = {
  id: string;
  nome: string;
  email: string;
  papel: PapelNaTrilha;
  /** Quantos eventos no período. É o que o filtro mostra ao lado do nome. */
  eventos: number;
};

/**
 * Quem aparece na trilha no período — para a barra de filtros da tela.
 *
 * **Sai da própria trilha, e não da lista de operadores.** Duas razões: o
 * filtro só oferece quem tem o que mostrar, e quem foi excluído do `users`
 * continua aparecendo pelo id, que é exatamente quem alguém poderia querer
 * esconder.
 *
 * **Não audita**, pelo mesmo motivo do enriquecimento da carteira: não é um
 * acesso novo, é a composição da mesma tela, que `operador.leu_trilha` já
 * gravou. Uma linha por desenho de barra de filtro é ruído que não responde
 * quem viu o dado de quem.
 */
export async function atoresNaTrilha(
  banco: Banco,
  operador: Operador,
  { desde, ate }: { desde?: Date | undefined; ate?: Date | undefined } = {},
): Promise<AtorNaTrilha[]> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx
      .select({
        id: auditLog.actorId,
        nome: users.nome,
        email: users.email,
        papel: auditLog.actorPapel,
        eventos: sql<number>`count(*)::int`,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.actorId))
      .where(
        and(
          // **O filtro é aqui, e o `flatMap` lá embaixo é só o estreitamento
          // que o `tsc` exige.** Os dois juntos é que produzem o
          // comportamento, e nenhum dos dois cai sozinho numa provocação —
          // então não apague este achando que é redundante: ele é o que
          // deixa o Postgres pular as linhas de sistema antes de agregar, e
          // elas são a maior parte da trilha (toda exceção que o worker
          // abre).
          isNotNull(auditLog.actorId),
          ...(desde === undefined ? [] : [gte(auditLog.ocorridoEm, desde)]),
          ...(ate === undefined ? [] : [lte(auditLog.ocorridoEm, ate)]),
        ),
      )
      .groupBy(auditLog.actorId, users.nome, users.email, auditLog.actorPapel)
      .orderBy(desc(sql`count(*)`));

    return linhas.flatMap((linha) => {
      if (linha.id === null || linha.papel === null) return [];
      return [
        {
          id: linha.id,
          // Quem não tem mais linha em `users` aparece pelo id encurtado. Não
          // é bonito, e é melhor que sumir: a ação aconteceu.
          nome: linha.nome ?? `Usuário ${linha.id.slice(0, 8)}`,
          email: linha.email ?? '—',
          papel: linha.papel,
          eventos: linha.eventos,
        },
      ];
    });
  });
}

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}
