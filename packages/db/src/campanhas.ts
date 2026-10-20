import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import type { Banco } from './client';
import { comContexto, type ContextoDeRequisicao } from './contexto';
import {
  auditLog,
  campanhas,
  conexoesMeta,
  controlesDaConta,
  propostasDeCampanha,
} from './schema/index';

/**
 * A campanha na Meta, do lado do banco — ADR-0020.
 *
 * Tudo aqui roda como `sistema`, menos a leitura do portal: o worker age sem
 * sessão, a partir do número (ADR-0014 §6). O token entra e sai **cifrado** —
 * quem cifra e decifra é o chamador, com a chave que só o servidor tem; o
 * banco nunca vê o token em claro.
 */

// ---------------------------------------------------------------------------
// Conexão
// ---------------------------------------------------------------------------

export type ContaDeAnuncioNaMeta = { id: string; nome: string; moeda: string; status: number };
export type PaginaNaMeta = {
  id: string;
  nome: string;
  instagram: { id: string; usuario: string } | undefined;
  local: { latitude: number; longitude: number; cidade: string | undefined } | undefined;
};
export type OpcoesDaMeta = { contas: ContaDeAnuncioNaMeta[]; paginas: PaginaNaMeta[] };

export type EscolhaDaMeta = { contaDeAnuncioId: string; paginaId: string };

export type ConexaoMeta = {
  accountId: string;
  tokenCifrado: string;
  tipoDeToken: string;
  tokenExpiraEm: Date | null;
  escopos: string[];
  contaDeAnuncioId: string | null;
  moeda: string | null;
  paginaId: string | null;
  paginaNome: string | null;
  instagramId: string | null;
  instagramUsuario: string | null;
  local: PaginaNaMeta['local'] | null;
  opcoes: OpcoesDaMeta;
  postsMostrados: PostMostrado[];
};

export type PostMostrado = { id: string; legenda: string };

/**
 * Grava (ou substitui) a conexão do negócio, com o que a Meta mostrou.
 *
 * A escolha anterior é apagada: a pessoa pode ter conectado com outro perfil,
 * e uma conta de anúncio escolhida antes que não aparece mais nas opções seria
 * uma escolha que o token novo não alcança.
 */
export async function gravarConexaoMeta(
  banco: Banco,
  dados: {
    accountId: string;
    tokenCifrado: string;
    tipoDeToken: string;
    tokenExpiraEm: Date | undefined;
    escopos: string[];
    usuarioMetaId: string | undefined;
    opcoes: OpcoesDaMeta;
  },
): Promise<void> {
  const valores = {
    tokenCifrado: dados.tokenCifrado,
    tipoDeToken: dados.tipoDeToken,
    tokenExpiraEm: dados.tokenExpiraEm ?? null,
    escopos: dados.escopos,
    usuarioMetaId: dados.usuarioMetaId ?? null,
    opcoes: dados.opcoes,
    contaDeAnuncioId: null,
    contaDeAnuncioNome: null,
    moeda: null,
    paginaId: null,
    paginaNome: null,
    instagramId: null,
    instagramUsuario: null,
    local: null,
    postsMostrados: [],
    atualizadaEm: new Date(),
  };
  await comContexto(banco, { papel: 'sistema', motivo: 'gravar conexão com a Meta' }, (tx) =>
    tx
      .insert(conexoesMeta)
      .values({ accountId: dados.accountId, ...valores })
      .onConflictDoUpdate({ target: conexoesMeta.accountId, set: valores }),
  );
}

export type EscolhaGravada =
  { ok: true } | { ok: false; motivo: 'sem_conexao' | 'fora_das_opcoes' | 'pagina_sem_instagram' };

/**
 * Grava a conta de anúncio e a Página escolhidas — **só entre as opções que a
 * Meta mostrou**. Um id vindo do formulário que não está nas opções é
 * recusado: senão o formulário viraria um jeito de apontar o token para a
 * conta de outra pessoa.
 *
 * A Página precisa ter Instagram profissional ligado (ADR-0012): é o
 * `instagram_user_id` que o anúncio exige junto do `page_id`.
 */
export async function escolherAtivosDaMeta(
  banco: Banco,
  { accountId, contaDeAnuncioId, paginaId }: { accountId: string } & EscolhaDaMeta,
): Promise<EscolhaGravada> {
  return comContexto(banco, { papel: 'sistema', motivo: 'escolher ativos da Meta' }, async (tx) => {
    const [conexao] = await tx
      .select({ opcoes: conexoesMeta.opcoes })
      .from(conexoesMeta)
      .where(eq(conexoesMeta.accountId, accountId))
      .limit(1);
    if (conexao === undefined) return { ok: false, motivo: 'sem_conexao' };

    const opcoes = conexao.opcoes as OpcoesDaMeta;
    const conta = opcoes.contas?.find((c) => c.id === contaDeAnuncioId);
    const pagina = opcoes.paginas?.find((p) => p.id === paginaId);
    if (conta === undefined || pagina === undefined)
      return { ok: false, motivo: 'fora_das_opcoes' };
    if (pagina.instagram === undefined) return { ok: false, motivo: 'pagina_sem_instagram' };

    await tx
      .update(conexoesMeta)
      .set({
        contaDeAnuncioId: conta.id,
        contaDeAnuncioNome: conta.nome,
        moeda: conta.moeda,
        paginaId: pagina.id,
        paginaNome: pagina.nome,
        instagramId: pagina.instagram.id,
        instagramUsuario: pagina.instagram.usuario,
        local: pagina.local ?? null,
        postsMostrados: [],
        atualizadaEm: new Date(),
      })
      .where(eq(conexoesMeta.accountId, accountId));
    return { ok: true };
  });
}

/** A conexão inteira, com o token cifrado. Só para o servidor que vai decifrar. */
export async function conexaoMetaDaConta(
  banco: Banco,
  accountId: string,
): Promise<ConexaoMeta | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'ler conexão com a Meta' }, async (tx) => {
    const [linha] = await tx
      .select()
      .from(conexoesMeta)
      .where(eq(conexoesMeta.accountId, accountId))
      .limit(1);
    if (linha === undefined) return undefined;
    return {
      accountId: linha.accountId,
      tokenCifrado: linha.tokenCifrado,
      tipoDeToken: linha.tipoDeToken,
      tokenExpiraEm: linha.tokenExpiraEm,
      escopos: linha.escopos,
      contaDeAnuncioId: linha.contaDeAnuncioId,
      moeda: linha.moeda,
      paginaId: linha.paginaId,
      paginaNome: linha.paginaNome,
      instagramId: linha.instagramId,
      instagramUsuario: linha.instagramUsuario,
      local: linha.local as ConexaoMeta['local'],
      opcoes: linha.opcoes as OpcoesDaMeta,
      postsMostrados: linha.postsMostrados as PostMostrado[],
    };
  });
}

/**
 * Apaga a conexão do negócio — o "desconectar" do portal.
 *
 * Apagar, e não marcar como inativa: a linha guarda o token cifrado, e token
 * que ninguém mais vai usar é risco sem contrapartida. As campanhas não
 * dependem desta linha (não há chave estrangeira para cá) — elas continuam na
 * conta do cliente, que é o que a tela promete.
 */
export async function apagarConexaoMeta(banco: Banco, accountId: string): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'apagar conexão com a Meta' }, (tx) =>
    tx.delete(conexoesMeta).where(eq(conexoesMeta.accountId, accountId)),
  );
}

export type ResumoDaConexao = {
  contaDeAnuncioNome: string | null;
  paginaNome: string | null;
  instagramUsuario: string | null;
  opcoes: OpcoesDaMeta;
  conectadaEm: Date;
};

/**
 * O que o portal mostra — lido **como o cliente**, pela RLS, e sem o token:
 * a coluna nem está no grant do papel.
 */
export async function resumoDaConexaoMeta(
  banco: Banco,
  sessao: { accountId: string; userId: string },
): Promise<ResumoDaConexao | undefined> {
  return comContexto(banco, { papel: 'cliente', ...sessao }, async (tx) => {
    const [linha] = await tx
      .select({
        contaDeAnuncioNome: conexoesMeta.contaDeAnuncioNome,
        paginaNome: conexoesMeta.paginaNome,
        instagramUsuario: conexoesMeta.instagramUsuario,
        opcoes: conexoesMeta.opcoes,
        conectadaEm: conexoesMeta.conectadaEm,
      })
      .from(conexoesMeta)
      .limit(1);
    return linha === undefined ? undefined : { ...linha, opcoes: linha.opcoes as OpcoesDaMeta };
  });
}

/** A lista numerada que o agente mostrou, na ordem — é por ela que "o 2" vira um post. */
export async function guardarPostsMostrados(
  banco: Banco,
  accountId: string,
  posts: PostMostrado[],
): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'guardar posts mostrados' }, (tx) =>
    tx
      .update(conexoesMeta)
      .set({ postsMostrados: posts, atualizadaEm: new Date() })
      .where(eq(conexoesMeta.accountId, accountId)),
  );
}

// ---------------------------------------------------------------------------
// Controles da conta
// ---------------------------------------------------------------------------

export type Controles = { isentaDeTaxa: boolean; escritaPausada: boolean };

export async function controlesDaContaDe(banco: Banco, accountId: string): Promise<Controles> {
  return comContexto(banco, { papel: 'sistema', motivo: 'ler controles da conta' }, async (tx) => {
    const [linha] = await tx
      .select({
        isentaDeTaxa: controlesDaConta.isentaDeTaxa,
        escritaPausada: controlesDaConta.escritaPausada,
      })
      .from(controlesDaConta)
      .where(eq(controlesDaConta.accountId, accountId))
      .limit(1);
    return linha ?? { isentaDeTaxa: false, escritaPausada: false };
  });
}

/**
 * Muda a isenção ou o interruptor — e **grava no `audit_log` na mesma
 * transação**. Isenção sem rastro é desconto que ninguém sabe quem deu.
 */
export async function definirControlesDaConta(
  banco: Banco,
  {
    accountId,
    mudanca,
    quem,
  }: {
    accountId: string;
    mudanca: Partial<Controles>;
    /** Quem mudou: um operador, ou o sistema com o motivo escrito. */
    quem: { papel: 'operador'; userId: string } | { papel: 'sistema'; motivo: string };
  },
): Promise<void> {
  const contexto =
    quem.papel === 'operador'
      ? { papel: 'operador' as const, userId: quem.userId }
      : { papel: 'sistema' as const, motivo: quem.motivo };

  await comContexto(banco, contexto, async (tx) => {
    const set = { ...mudanca, atualizadoEm: new Date() };
    await tx
      .insert(controlesDaConta)
      .values({ accountId, ...set })
      .onConflictDoUpdate({ target: controlesDaConta.accountId, set });
    await tx.insert(auditLog).values({
      accountId,
      actorId: quem.papel === 'operador' ? quem.userId : null,
      actorPapel: quem.papel === 'operador' ? 'operador' : null,
      action: 'controles_da_conta.alterados',
      target: `controles_da_conta:${accountId}`,
      metadata: { mudanca, ...(quem.papel === 'sistema' ? { motivo: quem.motivo } : {}) },
    });
  });
}

// ---------------------------------------------------------------------------
// Proposta e campanha
// ---------------------------------------------------------------------------

export type PropostaPendente = {
  id: string;
  contatoId: string;
  especificacao: Record<string, unknown>;
  resumo: string;
  expiraEm: Date;
};

/** 12 horas: o SIM de amanhã cedo vale, o da semana que vem não. */
const VALIDADE_DA_PROPOSTA_EM_HORAS = 12;

/** Grava a proposta nova, e a anterior pendente do negócio vira `substituida`. */
export async function gravarProposta(
  banco: Banco,
  dados: {
    accountId: string;
    contatoId: string;
    especificacao: Record<string, unknown>;
    resumo: string;
  },
): Promise<{ propostaId: string }> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'gravar proposta de campanha' },
    async (tx) => {
      await tx
        .update(propostasDeCampanha)
        .set({ estado: 'substituida', respondidaEm: new Date() })
        .where(
          and(
            eq(propostasDeCampanha.accountId, dados.accountId),
            eq(propostasDeCampanha.estado, 'pendente'),
          ),
        );
      const [criada] = await tx
        .insert(propostasDeCampanha)
        .values({
          ...dados,
          expiraEm: new Date(Date.now() + VALIDADE_DA_PROPOSTA_EM_HORAS * 3_600_000),
        })
        .returning({ id: propostasDeCampanha.id });
      if (criada === undefined) throw new Error('a proposta não foi gravada');
      return { propostaId: criada.id };
    },
  );
}

/** A proposta esperando SIM, se houver uma e ela não tiver vencido. */
export async function propostaPendente(
  banco: Banco,
  accountId: string,
): Promise<PropostaPendente | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'ler proposta pendente' }, async (tx) => {
    const [linha] = await tx
      .select()
      .from(propostasDeCampanha)
      .where(
        and(
          eq(propostasDeCampanha.accountId, accountId),
          eq(propostasDeCampanha.estado, 'pendente'),
          gt(propostasDeCampanha.expiraEm, new Date()),
        ),
      )
      .limit(1);
    if (linha === undefined) return undefined;
    return {
      id: linha.id,
      contatoId: linha.contatoId,
      especificacao: linha.especificacao as Record<string, unknown>,
      resumo: linha.resumo,
      expiraEm: linha.expiraEm,
    };
  });
}

/**
 * O SIM: a proposta vira `aceita` e a campanha nasce, **numa transação**.
 *
 * As duas travas contra subir duas vezes: o `update … where estado = …`
 * (dois SIM disputam a linha, um ganha) e o `unique (proposta_id)` de
 * `campanhas`. Devolve `undefined` para quem perdeu, e quem perdeu não chama
 * a Meta.
 *
 * `de` diz de onde a proposta vem: `pendente`, no SIM da conta isenta, que
 * sobe na hora e respeita o prazo de 12 horas; ou `aguardando_pagamento`,
 * quando quem chama é o webhook do pagamento. Aí o prazo não vale mais — a
 * pessoa já pagou dentro dele, e o PIX dura 30 minutos.
 */
export async function aceitarProposta(
  banco: Banco,
  dados: {
    propostaId: string;
    accountId: string;
    contaDeAnuncioId: string;
    verbaTotalCentavos: number;
    inicio: Date;
    termino: Date;
    de?: 'pendente' | 'aguardando_pagamento';
  },
): Promise<{ campanhaId: string } | undefined> {
  const de = dados.de ?? 'pendente';
  return comContexto(banco, { papel: 'sistema', motivo: 'aceitar proposta' }, async (tx) => {
    const aceitas = await tx
      .update(propostasDeCampanha)
      .set({ estado: 'aceita', respondidaEm: new Date() })
      .where(
        and(
          eq(propostasDeCampanha.id, dados.propostaId),
          eq(propostasDeCampanha.accountId, dados.accountId),
          eq(propostasDeCampanha.estado, de),
          ...(de === 'pendente' ? [gt(propostasDeCampanha.expiraEm, new Date())] : []),
        ),
      )
      .returning({ id: propostasDeCampanha.id });
    if (aceitas.length === 0) return undefined;

    const [campanha] = await tx
      .insert(campanhas)
      .values({
        accountId: dados.accountId,
        propostaId: dados.propostaId,
        contaDeAnuncioId: dados.contaDeAnuncioId,
        verbaTotalCentavos: dados.verbaTotalCentavos,
        inicio: dados.inicio,
        termino: dados.termino,
      })
      .onConflictDoNothing({ target: campanhas.propostaId })
      .returning({ id: campanhas.id });
    return campanha === undefined ? undefined : { campanhaId: campanha.id };
  });
}

/**
 * O SIM de conta que paga: a proposta sai de `pendente` e espera o PIX.
 *
 * É a trava contra cobrar duas vezes a mesma proposta: dois SIM disputam a
 * linha, um ganha, e só quem ganhou cria a cobrança. `false` para quem perdeu.
 */
export async function reservarPropostaParaPagamento(
  banco: Banco,
  { propostaId, accountId }: { propostaId: string; accountId: string },
): Promise<boolean> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'reservar proposta para o pagamento' },
    async (tx) => {
      const linhas = await tx
        .update(propostasDeCampanha)
        .set({ estado: 'aguardando_pagamento', respondidaEm: new Date() })
        .where(
          and(
            eq(propostasDeCampanha.id, propostaId),
            eq(propostasDeCampanha.accountId, accountId),
            eq(propostasDeCampanha.estado, 'pendente'),
            gt(propostasDeCampanha.expiraEm, new Date()),
          ),
        )
        .returning({ id: propostasDeCampanha.id });
      return linhas.length > 0;
    },
  );
}

/**
 * Desfaz a reserva quando a cobrança não chegou a nascer — o provedor recusou,
 * ou faltou o documento. A proposta volta a esperar o SIM, e nada foi cobrado.
 */
export async function liberarPropostaReservada(
  banco: Banco,
  { propostaId, accountId }: { propostaId: string; accountId: string },
): Promise<void> {
  await comContexto(
    banco,
    { papel: 'sistema', motivo: 'liberar proposta reservada' },
    async (tx) => {
      await tx
        .update(propostasDeCampanha)
        .set({ estado: 'pendente', respondidaEm: null })
        .where(
          and(
            eq(propostasDeCampanha.id, propostaId),
            eq(propostasDeCampanha.accountId, accountId),
            eq(propostasDeCampanha.estado, 'aguardando_pagamento'),
          ),
        );
    },
  );
}

export type PropostaGravada = PropostaPendente & { accountId: string; estado: string };

/** Uma proposta pelo id, em qualquer estado — o webhook do pagamento a procura assim. */
export async function propostaPorId(
  banco: Banco,
  propostaId: string,
): Promise<PropostaGravada | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'ler proposta' }, async (tx) => {
    const [linha] = await tx
      .select()
      .from(propostasDeCampanha)
      .where(eq(propostasDeCampanha.id, propostaId))
      .limit(1);
    if (linha === undefined) return undefined;
    return {
      id: linha.id,
      accountId: linha.accountId,
      contatoId: linha.contatoId,
      especificacao: linha.especificacao as Record<string, unknown>,
      resumo: linha.resumo,
      expiraEm: linha.expiraEm,
      estado: linha.estado,
    };
  });
}

/** Cada id que a Meta devolve, gravado antes do passo seguinte. */
export async function registrarProgressoDaCampanha(
  banco: Banco,
  campanhaId: string,
  progresso: Record<string, unknown>,
): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'progresso da campanha' }, (tx) =>
    tx
      .update(campanhas)
      .set({ progresso, atualizadaEm: new Date() })
      .where(eq(campanhas.id, campanhaId)),
  );
}

export async function concluirCampanha(
  banco: Banco,
  { campanhaId, estado, erro }: { campanhaId: string; estado: 'no_ar' | 'falhou'; erro?: string },
): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'concluir campanha' }, (tx) =>
    tx
      .update(campanhas)
      .set({ estado, erro: erro ?? null, atualizadaEm: new Date() })
      .where(eq(campanhas.id, campanhaId)),
  );
}

/** Quantas campanhas o negócio tem no ar — o agente usa para não prometer o que já existe. */
export async function campanhasNoAr(banco: Banco, accountId: string): Promise<number> {
  return comContexto(banco, { papel: 'sistema', motivo: 'contar campanhas no ar' }, async (tx) => {
    const [linha] = await tx
      .select({ total: sql<number>`count(*)::int` })
      .from(campanhas)
      .where(and(eq(campanhas.accountId, accountId), eq(campanhas.estado, 'no_ar')));
    return linha?.total ?? 0;
  });
}

/** Uma campanha que o SIM subiu, com o que a tela e a conversa precisam dela. */
export type CampanhaGravada = {
  id: string;
  estado: 'subindo' | 'no_ar' | 'falhou' | 'pausada';
  contaDeAnuncioId: string;
  verbaTotalCentavos: number;
  inicio: Date;
  termino: Date;
  /** O id da campanha na Meta, quando ela chegou a ser criada lá. */
  idNaMeta: string | undefined;
  /**
   * Como a campanha se chama **para o cliente**: só o assunto ("bolo de
   * pote"). O nome dela na Meta é outro — leva a marca `MKTZE`, o objetivo e
   * o período, e é montado em `@marketize/ads`, na subida.
   */
  nome: string;
  objetivo: 'mensagens' | 'alcance' | 'visitas_ao_perfil';
  postId: string | undefined;
  criadaEm: Date;
};

/**
 * As campanhas de uma conta, da mais nova para a mais antiga.
 *
 * **O contexto vem de quem chama.** O portal pergunta como `cliente`, e a RLS
 * faz o escopo; o worker pergunta como `sistema`, e o `where` por conta é o
 * que restringe — a conta vem do número, nunca da conversa.
 */
export async function campanhasDaConta(
  banco: Banco,
  contexto: ContextoDeRequisicao,
  accountId: string,
): Promise<CampanhaGravada[]> {
  return comContexto(banco, contexto, async (tx) => {
    const linhas = await tx
      .select({ c: campanhas, especificacao: propostasDeCampanha.especificacao })
      .from(campanhas)
      .innerJoin(propostasDeCampanha, eq(propostasDeCampanha.id, campanhas.propostaId))
      .where(eq(campanhas.accountId, accountId))
      .orderBy(desc(campanhas.criadaEm));

    return linhas.map(({ c, especificacao }) => {
      // `nome` é como o campo se chamava antes de 19/10/2026, quando ele
      // guardava "Padaria Souza · bolo de pote". As propostas daquela época
      // continuam legíveis por aqui.
      const esp = especificacao as {
        assunto?: string;
        nome?: string;
        objetivo?: string;
        postId?: string;
      };
      const progresso = c.progresso as { campanhaId?: string };
      return {
        id: c.id,
        estado: c.estado as CampanhaGravada['estado'],
        contaDeAnuncioId: c.contaDeAnuncioId,
        verbaTotalCentavos: c.verbaTotalCentavos,
        inicio: c.inicio,
        termino: c.termino,
        idNaMeta: progresso.campanhaId,
        nome: esp.assunto ?? esp.nome ?? 'Campanha',
        objetivo: (esp.objetivo ?? 'mensagens') as CampanhaGravada['objetivo'],
        postId: esp.postId,
        criadaEm: c.criadaEm,
      };
    });
  });
}

/**
 * Pausada ou no ar de novo — **depois** de a Meta aceitar.
 *
 * Só entre os dois estados de uma campanha que existe lá: uma que falhou ou
 * ainda está subindo não tem o que pausar. O `account_id` no `where` é a trava
 * de quem chama com a conta da sessão.
 */
export async function definirEstadoDaCampanha(
  banco: Banco,
  {
    campanhaId,
    accountId,
    estado,
  }: { campanhaId: string; accountId: string; estado: 'no_ar' | 'pausada' },
): Promise<boolean> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'pausar ou retomar campanha' },
    async (tx) => {
      const linhas = await tx
        .update(campanhas)
        .set({ estado, atualizadaEm: new Date() })
        .where(
          and(
            eq(campanhas.id, campanhaId),
            eq(campanhas.accountId, accountId),
            inArray(campanhas.estado, ['no_ar', 'pausada']),
          ),
        )
        .returning({ id: campanhas.id });
      return linhas.length > 0;
    },
  );
}
