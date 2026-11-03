import { and, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { briefingDe, type Briefing } from '@marketize/core/briefing';
import type { Banco } from './client';
import { comContexto } from './contexto';
import {
  accounts,
  contatos,
  contextosDoNegocio,
  conversaMensagens,
  planosEstrategicos,
  type EstadoDoPlanoNoBanco,
} from './schema/index';

/**
 * O que o agente lê e grava — `docs/AI-SPEC-agente.md` §4, migration 0005.
 *
 * Tudo aqui roda como `sistema`, menos o que o portal chama em nome do
 * cliente: o worker atende sem sessão, e quem já fixou de quem é o número é o
 * `quemE`, antes de chegar aqui (ADR-0014 §6).
 */

/** O que a chamada ao modelo custou, do jeito que fica gravado. */
export type ConsumoDaChamada = {
  modelo: string;
  tokensDeEntrada: number;
  tokensDeCacheLidos: number;
  tokensDeCacheEscritos: number;
  tokensDeSaida: number;
};

function colunasDe(consumo: ConsumoDaChamada | undefined) {
  if (consumo === undefined) return {};
  return {
    modelo: consumo.modelo,
    tokensEntrada: consumo.tokensDeEntrada,
    tokensCacheLidos: consumo.tokensDeCacheLidos,
    tokensCacheEscritos: consumo.tokensDeCacheEscritos,
    tokensSaida: consumo.tokensDeSaida,
  };
}

const SISTEMA = (motivo: string) => ({ papel: 'sistema', motivo }) as const;

// ---------------------------------------------------------------------------
// A conversa
// ---------------------------------------------------------------------------

export type FalaGravada = { papel: 'pessoa' | 'agente'; texto: string };

export async function registrarFala(
  banco: Banco,
  fala: FalaGravada & {
    contatoId: string;
    consumo?: ConsumoDaChamada | undefined;
    /**
     * O id que a Meta devolveu no envio, quando foi a gente que mandou.
     *
     * Guardá-lo é o que permite o aviso de entrega encontrar esta linha
     * depois. Sem ele, um `failed` chega com um id que não casa com nada e a
     * única coisa que a gente sabe é "alguma mensagem para esse número não
     * chegou" — o que não diz qual, e a que importa é sempre uma específica.
     */
    mensagemId?: string | undefined;
  },
): Promise<void> {
  await comContexto(banco, SISTEMA('registrar fala da conversa'), async (tx) => {
    await tx.insert(conversaMensagens).values({
      contatoId: fala.contatoId,
      papel: fala.papel,
      texto: fala.texto,
      mensagemId: fala.mensagemId ?? null,
      // O envio já voltou com 200 da Meta: `enviada` é o que se sabe agora.
      entrega: fala.mensagemId === undefined ? null : 'enviada',
      ...colunasDe(fala.consumo),
    });
  });
}

export type EntregaAnotada =
  | {
      /** O texto da mensagem que o aviso encontrou, para o log e para a fila. */
      texto: string;
      contatoId: string;
    }
  | undefined;

/**
 * Anota o aviso da Meta na linha do histórico que ele descreve.
 *
 * Devolve a linha quando encontrou, `undefined` quando não — e não encontrar é
 * normal: o recibo de leitura que a gente manda, as imagens e as mensagens de
 * antes de 20/10/2026 não têm id gravado. Quem chama decide o que fazer com o
 * silêncio; o que ele **não** deve fazer é tratá-lo como erro.
 *
 * **Só avança.** `lida` chega depois de `entregue`, mas a Meta não garante a
 * ordem de entrega dos webhooks, e um `enviada` atrasado sobrescrevendo um
 * `falhou` apagaria justamente a informação que a gente abriu esta porta para
 * ter.
 */
export async function anotarEntrega(
  banco: Banco,
  aviso: {
    mensagemId: string;
    estado: 'enviada' | 'entregue' | 'lida' | 'falhou';
    quando: Date;
    erro?: { codigo: number; titulo: string; detalhe: string | undefined } | undefined;
  },
): Promise<EntregaAnotada> {
  const ORDEM = { enviada: 1, entregue: 2, lida: 3, falhou: 4 };

  return comContexto(banco, SISTEMA('anotar entrega da mensagem'), async (tx) => {
    const [linha] = await tx
      .select({
        id: conversaMensagens.id,
        texto: conversaMensagens.texto,
        contatoId: conversaMensagens.contatoId,
        entrega: conversaMensagens.entrega,
      })
      .from(conversaMensagens)
      .where(eq(conversaMensagens.mensagemId, aviso.mensagemId))
      .limit(1);
    if (linha === undefined) return undefined;

    const atual = linha.entrega === null ? 0 : ORDEM[linha.entrega];
    if (ORDEM[aviso.estado] <= atual) return undefined;

    await tx
      .update(conversaMensagens)
      .set({
        entrega: aviso.estado,
        entregaEm: aviso.quando,
        entregaErroCodigo: aviso.erro?.codigo ?? null,
        entregaErro:
          aviso.erro === undefined
            ? null
            : [aviso.erro.titulo, aviso.erro.detalhe].filter((t) => t !== undefined).join(' — '),
      })
      .where(eq(conversaMensagens.id, linha.id));

    return { texto: linha.texto, contatoId: linha.contatoId };
  });
}

export type SinaisDaConversa = {
  /** Quantas mensagens a pessoa mandou desde `desde`. É o teto por hora. */
  falasDaPessoa: number;
  /** Quantas vezes este mesmo texto já chegou desde `desde`, sem contar o de agora. */
  vezesDesteTexto: number;
  /** Quando o agente falou por último. É contra ela que se mede resposta rápida demais. */
  ultimaFalaDoAgenteEm: Date | undefined;
  /** O silêncio por suspeita de robô, se houver um marcado. */
  silenciadoAte: Date | null;
};

/**
 * O que o webhook precisa para decidir se do outro lado tem gente.
 *
 * **Contado no banco, e não em memória**, pelo mesmo motivo das tentativas do
 * código de seis dígitos: o worker reinicia a cada deploy, e um laço de doze
 * horas atravessa vários. Contador em memória zera no meio do laço.
 *
 * Uma transação com quatro leituras pequenas, todas pelo índice do contato. A
 * mensagem de agora ainda não está gravada quando isto roda — por isso
 * `vezesDesteTexto` conta só as anteriores.
 */
export async function sinaisDaConversa(
  banco: Banco,
  contatoId: string,
  { texto, desde }: { texto?: string | undefined; desde: Date },
): Promise<SinaisDaConversa> {
  return comContexto(banco, SISTEMA('ler sinais da conversa'), async (tx) => {
    const daPessoa = and(
      eq(conversaMensagens.contatoId, contatoId),
      eq(conversaMensagens.papel, 'pessoa'),
      gte(conversaMensagens.criadoEm, desde),
    );

    const [falas] = await tx
      .select({ total: sql<number>`count(*)::int` })
      .from(conversaMensagens)
      .where(daPessoa);

    const [repetidas] =
      texto === undefined
        ? [{ total: 0 }]
        : await tx
            .select({ total: sql<number>`count(*)::int` })
            .from(conversaMensagens)
            .where(and(daPessoa, eq(conversaMensagens.texto, texto)));

    const [doAgente] = await tx
      .select({ em: conversaMensagens.criadoEm })
      .from(conversaMensagens)
      .where(and(eq(conversaMensagens.contatoId, contatoId), eq(conversaMensagens.papel, 'agente')))
      .orderBy(desc(conversaMensagens.criadoEm))
      .limit(1);

    const [contato] = await tx
      .select({ silenciadoAte: contatos.silenciadoAte })
      .from(contatos)
      .where(eq(contatos.id, contatoId))
      .limit(1);

    return {
      falasDaPessoa: falas?.total ?? 0,
      vezesDesteTexto: repetidas?.total ?? 0,
      ultimaFalaDoAgenteEm: doAgente?.em,
      silenciadoAte: contato?.silenciadoAte ?? null,
    };
  });
}

/** Cala o agente com este contato até `ate`. Vence sozinho: quem lê compara com agora. */
export async function silenciarContato(banco: Banco, contatoId: string, ate: Date): Promise<void> {
  await comContexto(banco, SISTEMA('silenciar suspeito de robô'), async (tx) => {
    await tx.update(contatos).set({ silenciadoAte: ate }).where(eq(contatos.id, contatoId));
  });
}

/**
 * Se o agente já mandou exatamente este texto ao contato desde `desde`.
 *
 * É o que impede a frase fixa de virar laço: robô responde a qualquer coisa,
 * e "Recebi sua mensagem" repetida 3.389 vezes foi quase toda a fatura de
 * outubro/2026.
 */
export async function agenteDisseDesde(
  banco: Banco,
  contatoId: string,
  texto: string,
  desde: Date,
): Promise<boolean> {
  return comContexto(banco, SISTEMA('conferir frase repetida'), async (tx) => {
    const [linha] = await tx
      .select({ id: conversaMensagens.id })
      .from(conversaMensagens)
      .where(
        and(
          eq(conversaMensagens.contatoId, contatoId),
          eq(conversaMensagens.papel, 'agente'),
          eq(conversaMensagens.texto, texto),
          gte(conversaMensagens.criadoEm, desde),
        ),
      )
      .limit(1);
    return linha !== undefined;
  });
}

/**
 * As últimas falas do contato, **da mais antiga para a mais nova** — a ordem
 * em que o modelo lê.
 *
 * Busca as N mais recentes e inverte: pedir as N primeiras em ordem crescente
 * devolveria o começo da conversa, que é o que menos importa.
 */
export async function historicoDaConversa(
  banco: Banco,
  contatoId: string,
  limite = 20,
): Promise<FalaGravada[]> {
  return comContexto(banco, SISTEMA('ler histórico da conversa'), async (tx) => {
    const linhas = await tx
      .select({ papel: conversaMensagens.papel, texto: conversaMensagens.texto })
      .from(conversaMensagens)
      .where(eq(conversaMensagens.contatoId, contatoId))
      .orderBy(desc(conversaMensagens.criadoEm), desc(conversaMensagens.id))
      .limit(limite);
    return linhas.reverse();
  });
}

// ---------------------------------------------------------------------------
// O briefing
// ---------------------------------------------------------------------------

export type NegocioDoCliente = {
  accountId: string;
  nome: string;
  /** A versão mais recente, ou `undefined` se o negócio ainda não tem briefing. */
  briefing: { contextoId: string; versao: number; dados: Briefing } | undefined;
  /** O estado do plano mais recente, ou `undefined` se nunca houve plano. */
  plano: EstadoDoPlanoNoBanco | undefined;
};

/**
 * Os negócios de um cliente, com o briefing e o plano mais recentes.
 *
 * Recebe os ids que `quemE` já resolveu pelo número — nunca um id vindo da
 * conversa.
 */
export async function negociosDoCliente(
  banco: Banco,
  accountIds: string[],
): Promise<NegocioDoCliente[]> {
  if (accountIds.length === 0) return [];

  return comContexto(banco, SISTEMA('ler negócios para o agente'), async (tx) => {
    const contas = await tx
      .select({ id: accounts.id, nome: accounts.nome })
      .from(accounts)
      .where(inArray(accounts.id, accountIds))
      .orderBy(accounts.criadaEm);

    const resultado: NegocioDoCliente[] = [];

    for (const conta of contas) {
      const [contexto] = await tx
        .select()
        .from(contextosDoNegocio)
        .where(eq(contextosDoNegocio.accountId, conta.id))
        .orderBy(desc(contextosDoNegocio.versao))
        .limit(1);

      const [plano] = await tx
        .select({ estado: planosEstrategicos.estado })
        .from(planosEstrategicos)
        .where(eq(planosEstrategicos.accountId, conta.id))
        .orderBy(desc(planosEstrategicos.criadoEm))
        .limit(1);

      resultado.push({
        accountId: conta.id,
        nome: conta.nome,
        briefing:
          contexto === undefined
            ? undefined
            : {
                contextoId: contexto.id,
                versao: contexto.versao,
                dados: briefingDe(contexto.dados),
              },
        plano: plano?.estado,
      });
    }

    return resultado;
  });
}

const VIOLACAO_DE_UNICIDADE = '23505';

function ehVioladaUnicidade(erro: unknown): boolean {
  let atual: unknown = erro;
  for (let i = 0; i < 10 && atual !== undefined; i += 1) {
    if (typeof atual === 'object' && atual !== null && 'code' in atual) {
      return (atual as { code: unknown }).code === VIOLACAO_DE_UNICIDADE;
    }
    atual = atual instanceof Error ? atual.cause : undefined;
  }
  return false;
}

/**
 * Grava uma versão nova do briefing — nunca altera a anterior (RF-08).
 *
 * A versão é calculada no próprio `insert`, e gravações simultâneas no mesmo
 * negócio disputam o `unique (account_id, versao)`: quem perde tenta de novo,
 * já com a versão seguinte. Três tentativas cobrem três escritores ao mesmo
 * tempo — mais do que a conversa e o portal juntos produzem no mesmo minuto.
 */
export async function gravarBriefing(
  banco: Banco,
  {
    accountId,
    dados,
    origem,
  }: { accountId: string; dados: Briefing; origem: 'conversa' | 'portal' },
): Promise<{ contextoId: string; versao: number }> {
  const tentar = () =>
    comContexto(banco, SISTEMA('gravar briefing'), async (tx) => {
      const [linha] = await tx
        .insert(contextosDoNegocio)
        .values({
          accountId,
          origem,
          dados,
          versao: sql`(select coalesce(max(versao), 0) + 1 from contextos_do_negocio where account_id = ${accountId})`,
        })
        .returning({ id: contextosDoNegocio.id, versao: contextosDoNegocio.versao });

      if (linha === undefined) throw new Error('briefing não foi gravado');
      return { contextoId: linha.id, versao: linha.versao };
    });

  for (let tentativa = 1; ; tentativa += 1) {
    try {
      return await tentar();
    } catch (erro) {
      if (!ehVioladaUnicidade(erro) || tentativa === 3) throw erro;
    }
  }
}

// ---------------------------------------------------------------------------
// O plano estratégico
// ---------------------------------------------------------------------------

/**
 * Depois disto, um plano "escrevendo" é dado como perdido.
 *
 * O índice único parcial impede dois planos sendo escritos para o mesmo
 * negócio. Sem prazo, um processo que caísse no meio da geração deixaria o
 * negócio travado para sempre — o pedido seguinte bateria no índice.
 */
const PRAZO_DE_ESCRITA_EM_MS = 15 * 60 * 1000;

/**
 * Abre um plano no estado `escrevendo`, ou devolve `undefined` se já há um.
 *
 * É o índice do banco que decide, e não uma consulta antes do `insert`: duas
 * mensagens "quero o plano" em paralelo passariam as duas por uma conferência.
 */
export async function iniciarPlano(
  banco: Banco,
  {
    accountId,
    contextoId,
    agora = new Date(),
  }: { accountId: string; contextoId: string; agora?: Date },
): Promise<{ planoId: string } | undefined> {
  try {
    return await comContexto(banco, SISTEMA('iniciar plano estratégico'), async (tx) => {
      await tx
        .update(planosEstrategicos)
        .set({ estado: 'falhou' })
        .where(
          and(
            eq(planosEstrategicos.accountId, accountId),
            eq(planosEstrategicos.estado, 'escrevendo'),
            lt(planosEstrategicos.criadoEm, new Date(agora.getTime() - PRAZO_DE_ESCRITA_EM_MS)),
          ),
        );

      const [plano] = await tx
        .insert(planosEstrategicos)
        .values({ accountId, contextoId })
        .returning({ id: planosEstrategicos.id });

      if (plano === undefined) throw new Error('plano não foi aberto');
      return { planoId: plano.id };
    });
  } catch (erro) {
    if (ehVioladaUnicidade(erro)) return undefined;
    throw erro;
  }
}

export type SecaoDoPlano = { titulo: string; corpo: string };

export async function concluirPlano(
  banco: Banco,
  {
    planoId,
    resumo,
    secoes,
    consumo,
  }: { planoId: string; resumo: string; secoes: SecaoDoPlano[]; consumo: ConsumoDaChamada },
): Promise<void> {
  await comContexto(banco, SISTEMA('concluir plano estratégico'), async (tx) => {
    await tx
      .update(planosEstrategicos)
      .set({ estado: 'pronto', resumo, secoes, prontoEm: new Date(), ...colunasDe(consumo) })
      .where(and(eq(planosEstrategicos.id, planoId), eq(planosEstrategicos.estado, 'escrevendo')));
  });
}

export async function falharPlano(
  banco: Banco,
  { planoId, consumo }: { planoId: string; consumo?: ConsumoDaChamada | undefined },
): Promise<void> {
  await comContexto(banco, SISTEMA('registrar falha do plano'), async (tx) => {
    await tx
      .update(planosEstrategicos)
      .set({ estado: 'falhou', ...colunasDe(consumo) })
      .where(and(eq(planosEstrategicos.id, planoId), eq(planosEstrategicos.estado, 'escrevendo')));
  });
}

export type PlanoParaLer = {
  id: string;
  estado: EstadoDoPlanoNoBanco;
  resumo: string | null;
  secoes: SecaoDoPlano[];
  prontoEm: Date | null;
  decididoEm: Date | null;
};

/**
 * O plano mais recente do negócio da sessão — para o portal.
 *
 * Roda como **cliente**: a RLS é quem garante que a sessão de um negócio não
 * lê o plano de outro, e não um `where` que a aplicação lembrou de pôr.
 */
export async function planoMaisRecente(
  banco: Banco,
  sessao: { accountId: string; userId: string },
): Promise<PlanoParaLer | undefined> {
  return comContexto(banco, { papel: 'cliente', ...sessao }, async (tx) => {
    const [plano] = await tx
      .select()
      .from(planosEstrategicos)
      .where(eq(planosEstrategicos.accountId, sessao.accountId))
      .orderBy(desc(planosEstrategicos.criadoEm))
      .limit(1);

    if (plano === undefined) return undefined;

    return {
      id: plano.id,
      estado: plano.estado,
      resumo: plano.resumo,
      secoes: secoesDe(plano.secoes),
      prontoEm: plano.prontoEm,
      decididoEm: plano.decididoEm,
    };
  });
}

/**
 * O cliente aprova ou rejeita o plano pronto (RF-21).
 *
 * Roda como cliente, e o banco recusa tudo que não seja isso: o grant cobre só
 * `estado` e `decidido_em`, e a política só deixa sair de `pronto` para
 * `aprovado` ou `rejeitado`. Devolve `false` quando não havia o que decidir —
 * plano de outro negócio, ainda escrevendo, ou já decidido.
 */
export async function decidirPlano(
  banco: Banco,
  sessao: { accountId: string; userId: string },
  { planoId, decisao }: { planoId: string; decisao: 'aprovado' | 'rejeitado' },
): Promise<boolean> {
  return comContexto(banco, { papel: 'cliente', ...sessao }, async (tx) => {
    const alterados = await tx
      .update(planosEstrategicos)
      .set({ estado: decisao, decididoEm: new Date() })
      .where(and(eq(planosEstrategicos.id, planoId), eq(planosEstrategicos.estado, 'pronto')))
      .returning({ id: planosEstrategicos.id });
    return alterados.length > 0;
  });
}

function secoesDe(valor: unknown): SecaoDoPlano[] {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return [];
    const { titulo, corpo } = item as Record<string, unknown>;
    return typeof titulo === 'string' && typeof corpo === 'string' ? [{ titulo, corpo }] : [];
  });
}

/**
 * O nome do negócio da sessão. O plano é "para a Padaria Souza", e o nome que
 * aparece é o do banco, lido como cliente — nunca o de uma fixture.
 */
export async function nomeDoNegocio(
  banco: Banco,
  sessao: { accountId: string; userId: string },
): Promise<string | undefined> {
  return comContexto(banco, { papel: 'cliente', ...sessao }, async (tx) => {
    const [conta] = await tx
      .select({ nome: accounts.nome })
      .from(accounts)
      .where(eq(accounts.id, sessao.accountId))
      .limit(1);
    return conta?.nome;
  });
}
