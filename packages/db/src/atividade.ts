import { and, desc, eq, inArray, isNotNull, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto } from './contexto';
import type { Operador } from './acesso-operador';
import {
  campanhas,
  excecoes,
  planosEstrategicos,
  propostasDeCampanha,
  type EstadoDoPlanoNoBanco,
} from './schema/index';

/**
 * O que os agentes fizeram — a tela `/atividade` do painel.
 *
 * **Derivado, e não lido de uma tabela de atividade**, porque não existe uma e
 * decidimos (15/10/2026) não criar uma antes do lançamento. A intenção que o
 * agente emitiu já está gravada em três lugares, cada um com o próprio estado:
 * `planos_estrategicos`, `propostas_de_campanha` com `campanhas`, e as
 * `excecoes` que o agente abre sobre si mesmo. Montar a lista a partir deles é
 * a mesma informação sem uma quarta cópia para manter em dia — e cópia de
 * estado é o que o `jornadasDe` da carteira já existe para não ter.
 *
 * **Uma chamada ao modelo não é uma intenção**, e é por isso que
 * `conversa_mensagens` não entra aqui: o agente de conversa chama o modelo em
 * toda mensagem e quase nunca emite ação nenhuma. Custo e latência por conta
 * são outra pergunta, e uma tabela `chamadas_ao_modelo` é o que a responderia
 * — fica para depois do lançamento.
 *
 * **O desfecho `bloqueada` não tem fonte hoje.** Ele é a política recusando
 * ação por iniciativa do agente (ADR-0010), e o worker ainda não chama
 * `avaliar()` de `@marketize/core/autonomia` — o `avaliarPedido` que ele usa
 * confere especificação de campanha, não política. O valor fica no tipo
 * porque a Fase 7/8 o preenche, e a tela diz que está vazio em vez de fingir
 * que nada foi barrado.
 */

export type DesfechoDaIntencao =
  /** O sistema executou. */
  | 'executada'
  /** Está acontecendo agora: plano sendo escrito, campanha subindo. */
  | 'em_curso'
  /** Parou à espera do cliente — o SIM, a aprovação do plano, o pagamento. */
  | 'aguardando'
  /**
   * Foi emitida e não virou nada: o cliente rejeitou o plano, a proposta
   * venceu ou foi substituída.
   *
   * Separado de `falhou` de propósito. "O cliente disse não" e "o agente
   * errou" levam o operador a coisas opostas, e juntá-los num desfecho só
   * faria a tela parecer cheia de erro num dia em que só houve cliente
   * pensando.
   */
  | 'sem_efeito'
  /** O agente tentou e não deu: plano que não saiu, campanha que a Meta recusou. */
  | 'falhou'
  /** A política recusou por iniciativa do agente. Sem fonte até a Fase 7/8. */
  | 'bloqueada';

export type IntencaoDoAgente = {
  id: string;
  accountId: string;
  agente: 'estrategista' | 'gestor-de-midia';
  acao: string;
  detalhe: string;
  quando: Date;
  desfecho: DesfechoDaIntencao;
};

const LIMITE_PADRAO = 100;

export async function atividadeDosAgentes(
  banco: Banco,
  operador: Operador,
  {
    accountId,
    desde,
    limite = LIMITE_PADRAO,
  }: { accountId?: string | undefined; desde?: Date | undefined; limite?: number } = {},
): Promise<IntencaoDoAgente[]> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    // As quatro consultas saem juntas: não dependem uma da outra, e
    // encadeadas virariam quatro idas ao banco somadas na latência da tela.
    const [planos, propostas, subidas, travadas] = await Promise.all([
      tx
        .select({
          id: planosEstrategicos.id,
          accountId: planosEstrategicos.accountId,
          estado: planosEstrategicos.estado,
          resumo: planosEstrategicos.resumo,
          criadoEm: planosEstrategicos.criadoEm,
          prontoEm: planosEstrategicos.prontoEm,
          decididoEm: planosEstrategicos.decididoEm,
        })
        .from(planosEstrategicos)
        .where(
          and(
            recorte(planosEstrategicos.accountId, accountId),
            // Pelo instante do desfecho, que é o que a lista ordena. Recortar
            // por `criado_em` esconderia o plano aberto na semana passada e
            // decidido hoje — justamente o que mudou nas últimas 24 horas.
            janela(
              sql`coalesce(${planosEstrategicos.decididoEm}, ${planosEstrategicos.prontoEm}, ${planosEstrategicos.criadoEm})`,
              desde,
            ),
          ),
        )
        .orderBy(desc(planosEstrategicos.criadoEm))
        .limit(limite),

      tx
        .select({
          id: propostasDeCampanha.id,
          accountId: propostasDeCampanha.accountId,
          estado: propostasDeCampanha.estado,
          resumo: propostasDeCampanha.resumo,
          criadaEm: propostasDeCampanha.criadaEm,
          respondidaEm: propostasDeCampanha.respondidaEm,
        })
        .from(propostasDeCampanha)
        .where(
          and(
            recorte(propostasDeCampanha.accountId, accountId),
            janela(
              sql`coalesce(${propostasDeCampanha.respondidaEm}, ${propostasDeCampanha.criadaEm})`,
              desde,
            ),
          ),
        )
        .orderBy(desc(propostasDeCampanha.criadaEm))
        .limit(limite),

      tx
        .select({
          id: campanhas.id,
          accountId: campanhas.accountId,
          estado: campanhas.estado,
          erro: campanhas.erro,
          resumo: propostasDeCampanha.resumo,
          criadaEm: campanhas.criadaEm,
          atualizadaEm: campanhas.atualizadaEm,
        })
        .from(campanhas)
        // `innerJoin` e não `leftJoin`: `proposta_id` é `not null` e única, e
        // é a proposta que carrega o resumo legível da campanha.
        .innerJoin(propostasDeCampanha, eq(propostasDeCampanha.id, campanhas.propostaId))
        .where(and(recorte(campanhas.accountId, accountId), janela(campanhas.atualizadaEm, desde)))
        .orderBy(desc(campanhas.criadaEm))
        .limit(limite),

      tx
        .select({
          id: excecoes.id,
          accountId: excecoes.accountId,
          tipo: excecoes.tipo,
          resumo: excecoes.resumo,
          vezes: excecoes.vezes,
          abertaEm: excecoes.abertaEm,
        })
        .from(excecoes)
        .where(
          and(
            inArray(excecoes.tipo, TIPOS_DO_AGENTE),
            // A exceção pode ser de um contato sem conta; a atividade é por
            // conta, e sem ela a linha não teria onde aparecer.
            isNotNull(excecoes.accountId),
            janela(excecoes.abertaEm, desde),
            ...(accountId === undefined ? [] : [eq(excecoes.accountId, accountId)]),
          ),
        )
        .orderBy(desc(excecoes.abertaEm))
        .limit(limite),
    ]);

    const intencoes: IntencaoDoAgente[] = [
      ...planos.map((p) => doPlano(p)),
      ...propostas.map((p) => daProposta(p)),
      ...subidas.map((c) => daCampanha(c)),
      ...travadas.flatMap((e) =>
        e.accountId === null ? [] : [daExcecao({ ...e, accountId: e.accountId })],
      ),
    ]
      // Ordenar e cortar **depois** de juntar: cada consulta já veio com o
      // próprio limite, e tomar as N mais recentes do conjunto é o que impede
      // uma fonte barulhenta de empurrar as outras para fora da tela.
      .sort((a, b) => b.quando.getTime() - a.quando.getTime())
      .slice(0, limite);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.leu_atividade_dos_agentes',
      alvo:
        accountId === undefined
          ? { tipo: 'plataforma', id: 'global' }
          : { tipo: 'account', id: accountId },
      ...(accountId === undefined ? {} : { accountId }),
      metadata: { quantidade: intencoes.length },
    });

    return intencoes;
  });
}

/** Os tipos de exceção que o agente abre **sobre si mesmo**. */
const TIPOS_DO_AGENTE = ['agente_sem_modelo', 'agente_afirmou_execucao'] as const;

/**
 * O recorte por conta, ou nada.
 *
 * `AnyPgColumn` porque as quatro consultas são de tabelas diferentes, e o tipo
 * de uma coluna do Drizzle carrega o nome da tabela — tipar pela coluna de uma
 * delas recusa as outras três.
 */
/**
 * A janela de tempo, ou nada.
 *
 * `gte` do Drizzle e não `sql` cru com o `Date` interpolado: com `sql` o
 * driver recebe o `Date` e não sabe ligá-lo no parâmetro, o `tsc` não vê, e o
 * recorte simplesmente não acontece.
 */
function janela(instante: SQL | AnyPgColumn, desde: Date | undefined) {
  // `gte(coluna, data)` liga; `gte(SQL, data)` não tipa, porque o overload
  // pede uma coluna. O `sql` com o `Date` como parâmetro nomeado liga igual —
  // o que não liga é interpolar o `Date` direto numa comparação crua.
  return desde === undefined ? sql`true` : sql`${instante} >= ${desde.toISOString()}::timestamptz`;
}

function recorte(coluna: AnyPgColumn, accountId: string | undefined) {
  return accountId === undefined ? sql`true` : eq(coluna, accountId);
}

// ---------------------------------------------------------------------------
// De cada tabela para a intenção
// ---------------------------------------------------------------------------

const DESFECHO_DO_PLANO = {
  escrevendo: 'em_curso',
  pronto: 'aguardando',
  aprovado: 'executada',
  // O cliente leu e disse não. Não é erro do agente, e é por isso que
  // `sem_efeito` existe separado de `falhou`.
  rejeitado: 'sem_efeito',
  falhou: 'falhou',
} as const satisfies Record<EstadoDoPlanoNoBanco, DesfechoDaIntencao>;

function doPlano(p: {
  id: string;
  accountId: string;
  estado: EstadoDoPlanoNoBanco;
  resumo: string | null;
  criadoEm: Date;
  prontoEm: Date | null;
  decididoEm: Date | null;
}): IntencaoDoAgente {
  return {
    id: `plano:${p.id}`,
    accountId: p.accountId,
    agente: 'estrategista',
    acao: 'Gerar plano estratégico',
    detalhe: DETALHE_DO_PLANO[p.estado](p.resumo),
    // O instante que o operador procura é o do **desfecho**, não o da
    // abertura: "quando isto virou isto". O plano que ainda escreve não tem
    // outro, e cai no de criação.
    quando: p.decididoEm ?? p.prontoEm ?? p.criadoEm,
    desfecho: DESFECHO_DO_PLANO[p.estado],
  };
}

const DETALHE_DO_PLANO: Record<EstadoDoPlanoNoBanco, (resumo: string | null) => string> = {
  escrevendo: () => 'O Estrategista está escrevendo o plano agora.',
  pronto: (resumo) => `${comResumo(resumo)} Esperando o cliente aprovar.`,
  aprovado: (resumo) => `${comResumo(resumo)} O cliente aprovou.`,
  rejeitado: (resumo) => `${comResumo(resumo)} O cliente rejeitou.`,
  falhou: () => 'A geração do plano não terminou. O próximo pedido escreve outro.',
};

/**
 * O resumo do plano, pronto para emendar numa frase.
 *
 * O ramo do nulo não é alcançável pelo produto — `plano_pronto_tem_conteudo`
 * (migration 0005) recusa plano fora de `escrevendo`/`falhou` sem resumo, e
 * esses dois estados usam textos que nem olham o resumo. Ele existe porque a
 * coluna é anulável e o `tsc` cobra, não porque alguma tela o mostre.
 */
function comResumo(resumo: string | null): string {
  return frase(resumo === null || resumo.trim() === '' ? 'Plano gerado' : resumo);
}

/**
 * Fecha a frase quando ela não se fecha sozinha.
 *
 * O `resumo` que o agente escreve não termina em ponto — "Pão quentinho até
 * as 10h — R$ 20/dia por 7 dias" —, e emendar a explicação direto produzia
 * "…por 7 dias Esperando o SIM do cliente.", que o olho lê como uma frase só
 * e truncada.
 */
function frase(texto: string): string {
  const limpo = texto.trim();
  return /[.!?…]$/.test(limpo) ? limpo : `${limpo}.`;
}

const DESFECHO_DA_PROPOSTA: Record<string, DesfechoDaIntencao> = {
  pendente: 'aguardando',
  aguardando_pagamento: 'aguardando',
  aceita: 'executada',
  substituida: 'sem_efeito',
  vencida: 'sem_efeito',
};

function daProposta(p: {
  id: string;
  accountId: string;
  estado: string;
  resumo: string;
  criadaEm: Date;
  respondidaEm: Date | null;
}): IntencaoDoAgente {
  return {
    id: `proposta:${p.id}`,
    accountId: p.accountId,
    agente: 'gestor-de-midia',
    acao: 'Propor campanha',
    detalhe: `${frase(p.resumo)} ${EXPLICACAO_DA_PROPOSTA[p.estado] ?? `Estado: ${p.estado}.`}`,
    quando: p.respondidaEm ?? p.criadaEm,
    desfecho: DESFECHO_DA_PROPOSTA[p.estado] ?? 'aguardando',
  };
}

const EXPLICACAO_DA_PROPOSTA: Record<string, string> = {
  pendente: 'Esperando o SIM do cliente.',
  aguardando_pagamento: 'O cliente disse sim; falta a taxa de gestão ser paga.',
  aceita: 'O cliente disse sim e a taxa foi paga.',
  substituida: 'O cliente pediu outra coisa antes de responder esta.',
  vencida: 'O prazo da proposta passou sem resposta.',
};

const DESFECHO_DA_CAMPANHA: Record<string, DesfechoDaIntencao> = {
  subindo: 'em_curso',
  no_ar: 'executada',
  pausada: 'executada',
  falhou: 'falhou',
};

function daCampanha(c: {
  id: string;
  accountId: string;
  estado: string;
  erro: string | null;
  resumo: string;
  criadaEm: Date;
  atualizadaEm: Date;
}): IntencaoDoAgente {
  const porque =
    c.estado === 'falhou' && c.erro !== null && c.erro.trim() !== ''
      ? frase(`A Meta recusou: ${c.erro.trim()}`)
      : (EXPLICACAO_DA_CAMPANHA[c.estado] ?? `Estado: ${c.estado}.`);

  return {
    id: `campanha:${c.id}`,
    accountId: c.accountId,
    agente: 'gestor-de-midia',
    acao: 'Subir campanha na Meta',
    detalhe: `${frase(c.resumo)} ${porque}`,
    quando: c.atualizadaEm,
    desfecho: DESFECHO_DA_CAMPANHA[c.estado] ?? 'em_curso',
  };
}

const EXPLICACAO_DA_CAMPANHA: Record<string, string> = {
  subindo: 'Subindo na Meta agora.',
  no_ar: 'Está no ar.',
  pausada: 'Está pausada.',
  falhou: 'Não subiu.',
};

const ACAO_DA_EXCECAO: Record<string, string> = {
  agente_sem_modelo: 'Responder sem o modelo',
  agente_afirmou_execucao: 'Afirmar que executou algo',
};

function daExcecao(e: {
  id: string;
  accountId: string;
  tipo: string;
  resumo: string;
  vezes: number;
  abertaEm: Date;
}): IntencaoDoAgente {
  return {
    id: `excecao:${e.id}`,
    accountId: e.accountId,
    // É o agente de conversa que abre as duas, e ele é o Gestor de Mídia
    // da tela: o Estrategista é chamada única, sem conversa.
    agente: 'gestor-de-midia',
    acao: ACAO_DA_EXCECAO[e.tipo] ?? e.tipo,
    detalhe:
      e.vezes > 1 ? `${frase(e.resumo)} Aconteceu ${String(e.vezes)} vezes.` : frase(e.resumo),
    quando: e.abertaEm,
    desfecho: 'falhou',
  };
}

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}
