import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Banco } from './client';
import { comContexto } from './contexto';
import { listarContas, type Operador } from './acesso-operador';
import { competenciaDe } from './pagamento';
import {
  accounts,
  campanhas,
  cobrancas,
  pedidosDeCampanha,
  conexoesMeta,
  contextosDoNegocio,
  planosEstrategicos,
} from './schema/index';

/**
 * A carteira como o painel do gestor precisa dela.
 *
 * **Mora aqui, e não no app, de propósito.** O gestor é a superfície que lê
 * *todas* as contas, e são as consultas de maior risco do produto: uma delas
 * sem `comContexto` é a diferença entre "o operador vê a carteira" e "qualquer
 * coisa vê tudo". Aqui elas ficam ao lado de `acesso-operador.ts`, que existe
 * exatamente para que não haja leitura de operador sem auditoria — e ficam
 * cobertas pela suíte contra Postgres real, que o app gestor não tem.
 *
 * **Nem toda coluna da tela existe como coluna no banco.** `accounts` tem id,
 * nome, bloqueio e data; segmento, cidade e verba saem do briefing que o
 * agente gravou, e o estado é derivado do que a conta já fez. Onde não há
 * dado, não há dado — a tela mostra o vazio honesto, nunca o exemplo.
 */

export type ContaNaCarteira = {
  id: string;
  nome: string;
  criadaEm: Date;
  bloqueada: boolean;
  /** Do briefing mais recente. Nulo enquanto o agente não gravou nenhum. */
  segmento: string | null;
  ondeFica: string | null;
  verbaMensalEmReais: number | null;
  /** Onde a conta está na jornada, derivado — nunca lido de uma coluna. */
  jornada: 'cadastrada' | 'contexto_completo' | 'plano_pronto' | 'ativando' | 'ativa';
  /**
   * O ciclo corrente em reais. Zero é zero de verdade — conta que não declarou
   * verba este mês, não placeholder.
   */
  verbaTaxavelNoCicloEmReais: number;
  taxaPagaNoCicloEmReais: number;
  /** `AAAA-MM` do ciclo a que os dois números acima se referem. */
  competencia: string;
  campanhasNoAr: number;
};

/**
 * Toda a carteira, com o que a lista do painel mostra.
 *
 * A leitura das contas passa por `listarContas`, que grava em `audit_log` na
 * mesma transação. O enriquecimento depois roda como `sistema` e **não** gera
 * registro próprio: ele não é um acesso novo, é a montagem da mesma lista que
 * já foi auditada. Uma linha de auditoria por conta aqui faria abrir a lista
 * virar dezenas de registros que não respondem nada além do que o primeiro já
 * respondeu.
 */
export async function carteira(
  banco: Banco,
  operador: Operador,
  agora: Date = new Date(),
): Promise<ContaNaCarteira[]> {
  const contas = await listarContas(banco, operador);
  if (contas.length === 0) return [];

  const competencia = competenciaDe(agora);
  const ids = contas.map((c) => c.id);
  const [briefings, jornadas, dinheiro, noAr] = await Promise.all([
    briefingsDe(banco, ids),
    jornadasDe(banco, ids),
    dinheiroDoCicloDe(banco, ids, competencia),
    campanhasNoArDe(banco, ids),
  ]);

  return contas
    .map((conta) => {
      const briefing = briefings.get(conta.id);
      return {
        id: conta.id,
        nome: conta.nome,
        criadaEm: conta.criadaEm,
        bloqueada: conta.bloqueadaEm !== null,
        segmento: briefing?.segmento ?? null,
        ondeFica: briefing?.ondeFica ?? null,
        verbaMensalEmReais: briefing?.verbaMensal ?? null,
        jornada: jornadas.get(conta.id) ?? 'cadastrada',
        verbaTaxavelNoCicloEmReais: dinheiro.get(conta.id)?.verbaTaxavelEmReais ?? 0,
        taxaPagaNoCicloEmReais: dinheiro.get(conta.id)?.taxaPagaEmReais ?? 0,
        competencia,
        campanhasNoAr: noAr.get(conta.id) ?? 0,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

type BriefingGravado = {
  segmento?: string | null;
  ondeFica?: string | null;
  verbaMensal?: number | null;
};

/**
 * O briefing mais recente de cada conta, numa consulta só.
 *
 * `distinct on` porque `contextos_do_negocio` é versionado — uma linha por
 * versão (RF-08) — e buscar a última de cada conta com um `select` por conta
 * é o N+1 que a lista existe para evitar: a carteira desenha dezenas de linhas.
 */
async function briefingsDe(banco: Banco, ids: string[]): Promise<Map<string, BriefingGravado>> {
  return comContexto(banco, { papel: 'sistema', motivo: 'montar a carteira' }, async (tx) => {
    const linhas = await tx
      .selectDistinctOn([contextosDoNegocio.accountId], {
        accountId: contextosDoNegocio.accountId,
        dados: contextosDoNegocio.dados,
      })
      .from(contextosDoNegocio)
      .where(inArray(contextosDoNegocio.accountId, ids))
      .orderBy(contextosDoNegocio.accountId, sql`versao desc`);

    return new Map(linhas.map((l) => [l.accountId, (l.dados ?? {}) as BriefingGravado]));
  });
}

/**
 * Onde cada conta está, **derivado do que ela já fez**.
 *
 * Estado em coluna é estado que alguém esquece de atualizar, e aqui o
 * esquecimento apareceria como uma conta parada no painel enquanto a campanha
 * dela roda — exatamente o erro que o painel existe para não cometer. Cada
 * degrau abaixo é uma pergunta que o banco já responde.
 */
async function jornadasDe(
  banco: Banco,
  ids: string[],
): Promise<Map<string, ContaNaCarteira['jornada']>> {
  return comContexto(banco, { papel: 'sistema', motivo: 'montar a carteira' }, async (tx) => {
    const idsDe = async (
      tabela:
        | typeof campanhas
        | typeof planosEstrategicos
        | typeof contextosDoNegocio
        | typeof conexoesMeta,
    ) =>
      new Set(
        (
          await tx
            .select({ accountId: tabela.accountId })
            .from(tabela)
            .where(inArray(tabela.accountId, ids))
        ).map((l) => l.accountId),
      );

    const [comCampanha, comPlano, comBriefing, comConexao] = await Promise.all([
      idsDe(campanhas),
      idsDe(planosEstrategicos),
      idsDe(contextosDoNegocio),
      idsDe(conexoesMeta),
    ]);

    return new Map(
      ids.map((id) => {
        if (comCampanha.has(id)) return [id, 'ativa'];
        if (comConexao.has(id)) return [id, 'ativando'];
        if (comPlano.has(id)) return [id, 'plano_pronto'];
        if (comBriefing.has(id)) return [id, 'contexto_completo'];
        return [id, 'cadastrada'];
      }),
    );
  });
}

/**
 * Só o nome de cada conta, para quem já leu uma lista e precisa nomeá-la.
 *
 * **Roda como `sistema` e não audita**, pelo mesmo motivo de `briefingsDe` e
 * `jornadasDe` logo acima: não é um acesso novo, é o enriquecimento de uma
 * lista que a leitura auditada já trouxe. O chamador passa os ids que *aquela*
 * leitura devolveu — nunca um conjunto que ele escolheu sozinho —, e é isso
 * que mantém o `sistema` honesto aqui: ele não amplia o alcance de nada.
 *
 * Existe porque a alternativa era `carteira()`, e `carteira()` passa por
 * `listarContas`, que grava `operador.listou_contas`. Usá-la para pôr nome nas
 * linhas da trilha faria **abrir a auditoria** deixar na trilha uma linha
 * dizendo que o operador abriu a carteira. Trilha que registra acesso que não
 * houve é pior que trilha incompleta: ela afirma o falso, e quem investiga
 * depois não tem como saber qual das duas coisas aconteceu.
 */
export async function nomesDasContas(banco: Banco, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();

  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'nomear contas de uma lista' },
    async (tx) => {
      const linhas = await tx
        .select({ id: accounts.id, nome: accounts.nome })
        .from(accounts)
        .where(inArray(accounts.id, ids));

      return new Map(linhas.map((l) => [l.id, l.nome]));
    },
  );
}

/**
 * O dinheiro do ciclo corrente, para a carteira inteira — numa consulta só.
 *
 * **`estadoDoCiclo` existe e é por conta**, e chamá-la uma vez por linha era o
 * N+1 que a lista existe para evitar: a carteira desenha dezenas de linhas, e
 * cada uma custaria três consultas. Aqui é um `group by` sobre o mesmo
 * conjunto de cobranças pagas na competência.
 *
 * Não devolve saldo de verba sem taxa: a lista mostra o que foi declarado e o
 * que foi cobrado, e crédito a vencer é pergunta de outra tela. Quem precisa
 * do estado completo de **uma** conta continua usando `estadoDoCiclo`, que é a
 * fonte do cálculo e não pode divergir desta.
 *
 * Roda como `sistema` e **não** audita, pelo mesmo motivo de `briefingsDe`
 * logo acima: é o enriquecimento de uma lista que `listarContas` já registrou,
 * sobre os ids que *aquela* leitura devolveu.
 */
export type DinheiroDoCiclo = {
  /** Verba declarada e paga no ciclo, menos a parte que veio da verba sem taxa. */
  verbaTaxavelEmReais: number;
  /** Taxa de gestão já paga no ciclo. */
  taxaPagaEmReais: number;
};

export async function dinheiroDoCicloDe(
  banco: Banco,
  ids: string[],
  competencia: string,
): Promise<Map<string, DinheiroDoCiclo>> {
  if (ids.length === 0) return new Map();

  return comContexto(banco, { papel: 'sistema', motivo: 'o ciclo na carteira' }, async (tx) => {
    const linhas = await tx
      .select({
        accountId: cobrancas.accountId,
        // Mesma soma de `estadoDoCiclo`, para as duas não divergirem: o que
        // veio da verba sem taxa não conta como investimento taxável.
        taxavel: sql<string>`coalesce(sum(${pedidosDeCampanha.verbaDeclarada} - ${cobrancas.saldoConsumido}), 0)`,
        pago: sql<string>`coalesce(sum(${cobrancas.valor}), 0)`,
      })
      .from(cobrancas)
      .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
      .where(
        and(
          inArray(cobrancas.accountId, ids),
          eq(cobrancas.competencia, competencia),
          eq(cobrancas.estado, 'paga'),
        ),
      )
      .groupBy(cobrancas.accountId);

    return new Map(
      linhas.map((l) => [
        l.accountId,
        { verbaTaxavelEmReais: Number(l.taxavel), taxaPagaEmReais: Number(l.pago) },
      ]),
    );
  });
}

/**
 * Quantas campanhas estão no ar em cada conta.
 *
 * `no_ar` e não `subindo`: a lista responde "o que está rodando agora", e uma
 * campanha ainda subindo não está gastando nada. Conta sem nenhuma não entra no
 * mapa — quem lê usa zero, que é a verdade.
 */
export async function campanhasNoArDe(banco: Banco, ids: string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();

  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'campanhas no ar na carteira' },
    async (tx) => {
      const linhas = await tx
        .select({ accountId: campanhas.accountId, quantas: sql<number>`count(*)::int` })
        .from(campanhas)
        .where(and(inArray(campanhas.accountId, ids), eq(campanhas.estado, 'no_ar')))
        .groupBy(campanhas.accountId);

      return new Map(linhas.map((l) => [l.accountId, l.quantas]));
    },
  );
}
