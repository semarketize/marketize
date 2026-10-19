import { desc, eq } from 'drizzle-orm';
import { briefingDe, type Briefing } from '@marketize/core/briefing';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto } from './contexto';
import type { Operador } from './acesso-operador';
import { contextosDoNegocio, planosEstrategicos, type EstadoDoPlanoNoBanco } from './schema/index';

/**
 * O contexto de uma conta como o painel precisa dele — o que os agentes leram.
 *
 * **Versionado, e a tela mostra isso.** `contextos_do_negocio` grava uma linha
 * por versão (RF-08) e nunca altera a anterior, justamente para a pergunta "o
 * que mudou desde a última vez" ter resposta. Devolver só a versão corrente
 * jogaria fora a metade do dado que torna a tabela versionada útil — e é
 * exatamente essa metade que um operador procura quando o cliente diz que o
 * anúncio mudou de tom.
 *
 * Audita com ação própria, pelo mesmo motivo de `operador.leu_conversa`: o
 * briefing é o que o cliente respondeu sobre o próprio negócio, no texto dele.
 */

export type VersaoDoBriefing = {
  id: string;
  versao: number;
  origem: 'conversa' | 'portal';
  criadoEm: Date;
  dados: Briefing;
};

export type PlanoNoPainel = {
  id: string;
  estado: EstadoDoPlanoNoBanco;
  resumo: string | null;
  criadoEm: Date;
  prontoEm: Date | null;
  decididoEm: Date | null;
  /** A versão do briefing que gerou este plano, quando ela ainda existe. */
  versaoDoBriefing: number | undefined;
};

export type ContextoNoPainel = {
  /** Da mais recente para a mais antiga. Vazio quando o agente nunca gravou nada. */
  versoes: VersaoDoBriefing[];
  /** O plano mais recente, ou `undefined` se nunca houve nenhum. */
  plano: PlanoNoPainel | undefined;
};

/**
 * Quantas versões a tela mostra.
 *
 * O histórico cresce uma linha por conversa que ensina algo novo, e vinte
 * cobrem com folga o que alguém lê de uma vez. A versão corrente é sempre a
 * primeira, então o corte nunca esconde o que importa — só o começo da
 * história.
 */
const LIMITE_DE_VERSOES = 20;

export async function contextoNoPainel(
  banco: Banco,
  operador: Operador,
  accountId: string,
): Promise<ContextoNoPainel> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx
      .select({
        id: contextosDoNegocio.id,
        versao: contextosDoNegocio.versao,
        origem: contextosDoNegocio.origem,
        criadoEm: contextosDoNegocio.criadoEm,
        dados: contextosDoNegocio.dados,
      })
      .from(contextosDoNegocio)
      .where(eq(contextosDoNegocio.accountId, accountId))
      .orderBy(desc(contextosDoNegocio.versao))
      .limit(LIMITE_DE_VERSOES);

    const [plano] = await tx
      .select({
        id: planosEstrategicos.id,
        estado: planosEstrategicos.estado,
        resumo: planosEstrategicos.resumo,
        contextoId: planosEstrategicos.contextoId,
        criadoEm: planosEstrategicos.criadoEm,
        prontoEm: planosEstrategicos.prontoEm,
        decididoEm: planosEstrategicos.decididoEm,
      })
      .from(planosEstrategicos)
      .where(eq(planosEstrategicos.accountId, accountId))
      .orderBy(desc(planosEstrategicos.criadoEm))
      .limit(1);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.leu_contexto_do_negocio',
      alvo: { tipo: 'account', id: accountId },
      accountId,
      metadata: { versoes: linhas.length, temPlano: plano !== undefined },
    });

    const versoes = linhas.map((l) => ({
      id: l.id,
      versao: l.versao,
      origem: l.origem,
      criadoEm: l.criadoEm,
      // `briefingDe` em vez de um cast: `dados` é `jsonb` e pode trazer
      // qualquer coisa que uma versão antiga do agente gravou. Ele normaliza
      // campo a campo e devolve nulo no que não reconhece, que é o que impede
      // a tela de explodir num briefing escrito por um esquema anterior.
      dados: briefingDe(l.dados),
    }));

    return {
      versoes,
      plano:
        plano === undefined
          ? undefined
          : {
              id: plano.id,
              estado: plano.estado,
              resumo: plano.resumo,
              criadoEm: plano.criadoEm,
              prontoEm: plano.prontoEm,
              decididoEm: plano.decididoEm,
              // A versão, e não o id: a tela diz "gerado sobre a versão 3", e
              // um uuid ali não diz nada a ninguém. `undefined` quando o
              // contexto que o gerou caiu fora do recorte das vinte.
              versaoDoBriefing: versoes.find((v) => v.id === plano.contextoId)?.versao,
            },
    };
  });
}

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}
