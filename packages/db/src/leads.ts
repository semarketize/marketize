import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { LeadCapturado } from '@marketize/core/lead';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto, type BancoComContexto } from './contexto';
import type { Operador } from './acesso-operador';
import { contatos, etiquetas, leads, leadsEtiquetas } from './schema/index';

/**
 * Os leads da captação — a escrita da página pública e a leitura do CRM.
 *
 * **As duas pontas falam com o banco por papéis diferentes**, e é o ponto
 * inteiro do módulo. A página escreve como `captura`, que não tem privilégio
 * em tabela nenhuma: ela chama `registrar_lead` e não recebe nada de volta. O
 * painel lê como `operador`, com o `select` que ele já tem.
 *
 * Essa separação não é teatro. Até a 0012 a única credencial de aplicação era
 * `marketize_app`, membro dos três papéis — um servidor de captação com ela
 * poderia virar operador e ler a carteira inteira.
 */

/* -------------------------------------------------------------------------
   A escrita — como `captura`
   ------------------------------------------------------------------------- */

/**
 * Grava o lead, aplica a etiqueta da campanha e registra a procedência.
 *
 * Tudo numa chamada de função, porque é tudo o que o papel sabe fazer. Repetir
 * o mesmo telefone atualiza as respostas e soma em `enviado_vezes`; o
 * consentimento original e a data de entrada **não** se mexem.
 */
export async function registrarLead(
  banco: Banco,
  lead: LeadCapturado & { suspeito?: boolean | undefined },
): Promise<void> {
  await comContexto(banco, { papel: 'captura', origem: lead.origem }, async (tx) => {
    await tx.execute(sql`
      select public.registrar_lead(
        ${lead.telefone},
        ${lead.nome},
        ${lead.negocio},
        ${lead.instagram},
        ${lead.segmento},
        ${lead.origem},
        ${lead.consentimentoVersao},
        ${lead.consentimentoEm.toISOString()}::timestamptz,
        ${lead.suspeito ?? false}
      )
    `);
  });
}

/* -------------------------------------------------------------------------
   A leitura — como `operador`
   ------------------------------------------------------------------------- */

/** Onde o lead está no funil, derivado e nunca guardado. */
export type EstadoNoFunil = 'lead' | 'falou' | 'cliente';

export type EtiquetaNoPainel = { id: string; nome: string; cor: string };

export type LeadNoPainel = {
  id: string;
  nome: string;
  telefone: string;
  negocio: string;
  instagram: string | null;
  segmento: string;
  origem: string;
  suspeito: boolean;
  observacao: string | null;
  enviadoVezes: number;
  criadoEm: Date;
  estado: EstadoNoFunil;
  etiquetas: EtiquetaNoPainel[];
};

export type FiltroDeLeads = {
  /** Um lead só, para a tela de detalhe. Reusa o mesmo recorte da lista. */
  id?: string | undefined;
  origem?: string | undefined;
  etiquetaId?: string | undefined;
  estado?: EstadoNoFunil | undefined;
  busca?: string | undefined;
  limite?: number;
};

/**
 * Quinhentos por tela.
 *
 * Mais alto que o limite da trilha porque aqui a operação é trabalhar a lista
 * inteira de um evento — e uma feira produz centenas, não dezenas. Mais baixo
 * que "tudo" porque uma tela que tenta desenhar dez mil linhas não é uma tela.
 */
const LIMITE_PADRAO = 500;

export async function leadsNoPainel(
  banco: Banco,
  operador: Operador,
  filtro: FiltroDeLeads = {},
): Promise<LeadNoPainel[]> {
  return comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) => {
    const linhas = await buscar(tx, filtro);

    /*
      **Abrir a lista e abrir uma pessoa não são o mesmo evento**, e o alvo é
      o que os separa. Registrar os dois como `plataforma:global` faria a
      ficha de alguém aparecer na trilha como "leu o CRM e achou 1" — que numa
      investigação lê como uma varredura que não houve, e esconde a única
      linha que responde "quem abriu o cadastro dessa pessoa".
    */
    await auditoriaEm(tx).registrar({
      ator: { tipo: 'operador', id: operador.id, papel: operador.papel },
      acao: 'operador.leu_leads',
      alvo:
        filtro.id === undefined
          ? { tipo: 'plataforma', id: 'global' }
          : { tipo: 'lead', id: filtro.id },
      metadata:
        filtro.id === undefined ? { quantos: linhas.length, ...recorte(filtro) } : { ficha: true },
    });

    return linhas;
  });
}

/**
 * O mesmo recorte da tela, para o arquivo — e com ação própria na auditoria.
 *
 * **Não é `leadsNoPainel` com outro nome.** Ler a tela e tirar a lista do
 * prédio são coisas diferentes, e registrá-las com a mesma ação apagaria a
 * única que alguém vai procurar depois. O `metadata` guarda quantas linhas e
 * qual filtro, que é o que responde "o que exatamente saiu".
 */
export async function leadsParaExportar(
  banco: Banco,
  operador: Operador,
  filtro: FiltroDeLeads = {},
): Promise<LeadNoPainel[]> {
  return comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) => {
    const linhas = await buscar(tx, { ...filtro, limite: filtro.limite ?? 10_000 });

    await auditoriaEm(tx).registrar({
      ator: { tipo: 'operador', id: operador.id, papel: operador.papel },
      acao: 'operador.exportou_leads',
      alvo: { tipo: 'plataforma', id: 'global' },
      metadata: { quantos: linhas.length, ...recorte(filtro) },
    });

    return linhas;
  });
}

/** O filtro em forma de metadata — sem o texto da busca, que é dado de quem procura. */
function recorte(filtro: FiltroDeLeads): Record<string, unknown> {
  return {
    ...(filtro.origem === undefined ? {} : { origem: filtro.origem }),
    ...(filtro.etiquetaId === undefined ? {} : { etiqueta: filtro.etiquetaId }),
    ...(filtro.estado === undefined ? {} : { estado: filtro.estado }),
    ...(filtro.busca === undefined || filtro.busca === '' ? {} : { comBusca: true }),
  };
}

/**
 * A consulta, sem auditar — para as duas funções acima não gravarem duas
 * linhas quando uma delas chamar a outra.
 *
 * **Duas consultas, nunca N+1.** A primeira traz os leads com o funil; a
 * segunda traz as etiquetas de todos eles de uma vez, e a costura é em
 * memória. Um `json_agg` faria em uma, ao custo de uma linha de SQL que
 * ninguém relê com prazer.
 */
async function buscar(tx: BancoComContexto, filtro: FiltroDeLeads): Promise<LeadNoPainel[]> {
  const condicoes = [];

  if (filtro.id !== undefined) condicoes.push(eq(leads.id, filtro.id));
  if (filtro.origem !== undefined) condicoes.push(eq(leads.origem, filtro.origem));

  if (filtro.etiquetaId !== undefined) {
    condicoes.push(
      sql`exists (select 1 from ${leadsEtiquetas} le
                 where le.lead_id = ${leads.id} and le.etiqueta_id = ${filtro.etiquetaId})`,
    );
  }

  /*
    O funil em SQL, e não depois em JS: filtrar em memória depois de um
    `limit` devolveria uma página com menos linhas do que cabe — e a pessoa
    concluiria que não há mais leads daquele estado.
  */
  if (filtro.estado === 'cliente') condicoes.push(isNotNull(contatos.userId));
  if (filtro.estado === 'falou') {
    condicoes.push(and(isNotNull(contatos.id), isNull(contatos.userId)));
  }
  if (filtro.estado === 'lead') condicoes.push(isNull(contatos.id));

  if (filtro.busca !== undefined && filtro.busca.trim() !== '') {
    // Os dígitos soltos acham o telefone mesmo digitado com máscara.
    const texto = `%${filtro.busca.trim()}%`;
    const digitos = filtro.busca.replace(/\D/g, '');
    const porTelefone =
      digitos === '' ? undefined : sql`${leads.telefone} like ${'%' + digitos + '%'}`;
    condicoes.push(
      or(
        sql`${leads.nome} ilike ${texto}`,
        sql`${leads.negocio} ilike ${texto}`,
        ...(porTelefone === undefined ? [] : [porTelefone]),
      ),
    );
  }

  const linhas = await tx
    .select({
      id: leads.id,
      nome: leads.nome,
      telefone: leads.telefone,
      negocio: leads.negocio,
      instagram: leads.instagram,
      segmento: leads.segmento,
      origem: leads.origem,
      suspeito: leads.suspeito,
      observacao: leads.observacao,
      enviadoVezes: leads.enviadoVezes,
      criadoEm: leads.criadoEm,
      contatoId: contatos.id,
      userId: contatos.userId,
    })
    .from(leads)
    /*
      **O funil é uma junção por telefone, e não uma coluna.**

      `leftJoin` porque a maioria dos leads nunca vai falar com o agente, e
      junção interna esconderia exatamente quem ainda precisa de atenção. Os
      dois lados guardam E.164 por `check`, que é o que faz isto casar.
    */
    .leftJoin(contatos, eq(contatos.telefone, leads.telefone))
    .where(condicoes.length === 0 ? undefined : and(...condicoes))
    .orderBy(desc(leads.criadoEm), desc(leads.id))
    .limit(filtro.limite ?? LIMITE_PADRAO);

  if (linhas.length === 0) return [];

  const marcadas = await tx
    .select({
      leadId: leadsEtiquetas.leadId,
      id: etiquetas.id,
      nome: etiquetas.nome,
      cor: etiquetas.cor,
    })
    .from(leadsEtiquetas)
    .innerJoin(etiquetas, eq(etiquetas.id, leadsEtiquetas.etiquetaId))
    .where(
      inArray(
        leadsEtiquetas.leadId,
        linhas.map((l) => l.id),
      ),
    )
    .orderBy(etiquetas.nome);

  const porLead = new Map<string, EtiquetaNoPainel[]>();
  for (const m of marcadas) {
    const lista = porLead.get(m.leadId) ?? [];
    lista.push({ id: m.id, nome: m.nome, cor: m.cor });
    porLead.set(m.leadId, lista);
  }

  return linhas.map(({ contatoId, userId, ...lead }) => ({
    ...lead,
    estado: userId !== null ? 'cliente' : contatoId !== null ? 'falou' : 'lead',
    etiquetas: porLead.get(lead.id) ?? [],
  }));
}

/* -------------------------------------------------------------------------
   As etiquetas
   ------------------------------------------------------------------------- */

export type EtiquetaComContagem = EtiquetaNoPainel & { quantos: number };

/**
 * As listas que existem, com quantos leads em cada.
 *
 * **Não audita.** É a moldura da tela de leads — o seletor de filtro —, e a
 * leitura do conteúdo já foi registrada por `leadsNoPainel`. Gravar as duas
 * faria "Abriu o CRM" aparecer em dobro em toda navegação.
 */
export async function etiquetasDoPainel(
  banco: Banco,
  operador: Operador,
): Promise<EtiquetaComContagem[]> {
  return comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) =>
    tx
      .select({
        id: etiquetas.id,
        nome: etiquetas.nome,
        cor: etiquetas.cor,
        quantos: sql<number>`(select count(*)::int from ${leadsEtiquetas} le
                              where le.etiqueta_id = ${etiquetas.id})`,
      })
      .from(etiquetas)
      .orderBy(etiquetas.nome),
  );
}

export type MudancaDeEtiqueta = { leadId: string; etiquetaId: string };

/** Põe o lead numa lista. Repetir não é erro — a pessoa já está lá. */
export async function etiquetar(
  banco: Banco,
  operador: Operador,
  { leadId, etiquetaId }: MudancaDeEtiqueta,
): Promise<void> {
  await mexerNaEtiqueta(banco, operador, { leadId, etiquetaId }, 'aplicou');
}

/** Tira o lead de uma lista. */
export async function desetiquetar(
  banco: Banco,
  operador: Operador,
  { leadId, etiquetaId }: MudancaDeEtiqueta,
): Promise<void> {
  await mexerNaEtiqueta(banco, operador, { leadId, etiquetaId }, 'tirou');
}

async function mexerNaEtiqueta(
  banco: Banco,
  operador: Operador,
  { leadId, etiquetaId }: MudancaDeEtiqueta,
  o_que: 'aplicou' | 'tirou',
): Promise<void> {
  await comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) => {
    if (o_que === 'aplicou') {
      await tx
        .insert(leadsEtiquetas)
        .values({ leadId, etiquetaId, aplicadaPor: operador.id })
        .onConflictDoNothing();
    } else {
      await tx
        .delete(leadsEtiquetas)
        .where(and(eq(leadsEtiquetas.leadId, leadId), eq(leadsEtiquetas.etiquetaId, etiquetaId)));
    }

    // Escrita e auditoria na mesma transação, sempre.
    await auditoriaEm(tx).registrar({
      ator: { tipo: 'operador', id: operador.id, papel: operador.papel },
      acao: 'operador.etiquetou_lead',
      alvo: { tipo: 'lead', id: leadId },
      metadata: { etiqueta: etiquetaId, o_que },
    });
  });
}

/** Cria uma lista nova. O nome é único: duas listas com o mesmo nome são uma. */
export async function criarEtiqueta(
  banco: Banco,
  operador: Operador,
  { nome, cor }: { nome: string; cor: string },
): Promise<EtiquetaNoPainel | undefined> {
  return comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) => {
    const [criada] = await tx
      .insert(etiquetas)
      .values({ nome: nome.trim(), cor, criadoPor: operador.id })
      .onConflictDoNothing()
      .returning({ id: etiquetas.id, nome: etiquetas.nome, cor: etiquetas.cor });

    return criada;
  });
}

/** A nota do operador sobre um lead — o único campo da tabela que ele escreve. */
export async function anotarLead(
  banco: Banco,
  operador: Operador,
  { leadId, observacao }: { leadId: string; observacao: string },
): Promise<void> {
  await comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) => {
    const texto = observacao.trim();
    await tx
      .update(leads)
      .set({ observacao: texto === '' ? null : texto, atualizadoEm: new Date() })
      .where(eq(leads.id, leadId));

    await auditoriaEm(tx).registrar({
      ator: { tipo: 'operador', id: operador.id, papel: operador.papel },
      acao: 'operador.anotou_lead',
      alvo: { tipo: 'lead', id: leadId },
      // O texto da nota **não** vai para a auditoria: ela registra que alguém
      // anotou, não o que foi anotado. Metadata não é lugar de texto livre.
      metadata: { apagou: texto === '' },
    });
  });
}

/** As campanhas que já trouxeram lead — para o seletor de origem da tela. */
export async function origensComLead(banco: Banco, operador: Operador): Promise<string[]> {
  return comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) => {
    const linhas = await tx
      .selectDistinct({ origem: leads.origem })
      .from(leads)
      .orderBy(leads.origem);
    return linhas.map((l) => l.origem);
  });
}

/** Quantos leads existem, para o contador do menu e o vazio honesto. */
export async function quantosLeads(banco: Banco, operador: Operador): Promise<number> {
  return comContexto(banco, { papel: 'operador', userId: operador.id }, async (tx) => {
    const [linha] = await tx.select({ total: sql<number>`count(*)::int` }).from(leads);
    return linha?.total ?? 0;
  });
}
