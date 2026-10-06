import { randomBytes } from 'node:crypto';
import { and, eq, isNull, lte, sql } from 'drizzle-orm';
import type { Banco } from './client';
import { comContexto, type ContextoDeRequisicao } from './contexto';
import { accounts, cobrancas, pedidosDeCampanha, webhookEventos } from './schema/index';

/**
 * Pedido de campanha e cobrança da taxa — ADR-0009, ADR-0018.
 *
 * **O valor nunca chega aqui do cliente.** Quem chama já calculou a taxa com
 * `calcularCobranca`, no servidor, a partir do estado do ciclo. Esta camada
 * grava o que lhe derem — então a defesa do invariante está em quem chama ter
 * um só caminho, `app/_dados/pagamento.ts`, e em o cliente não ter `insert`
 * nem `update` nestas tabelas no banco (migration 0003 §4).
 *
 * **Nada aqui marca cobrança como paga a pedido do cliente.** `marcarPaga` é
 * alcançada pelo webhook, e é por isso que ela exige o `id_no_provedor` em vez
 * da referência pública: a referência é o que o cliente tem na mão.
 */

const PROVEDOR = 'asaas';

/**
 * 32 bytes de CSPRNG, em base64url — os mesmos 256 bits do link mágico.
 *
 * **Mesma força, credencial diferente.** A referência não troca por sessão e
 * pode ser lida várias vezes enquanto a pessoa paga, ao contrário do link, que
 * queima no primeiro uso. O que as iguala é serem bearer: quem tem a string
 * alcança o objeto, então a entropia tem de ser a de uma senha, não a de um id.
 */
function sortearReferencia(): string {
  return randomBytes(32).toString('base64url');
}

/** Reais em string, que é como `numeric(14,2)` entra e sai do Drizzle. */
const emNumeric = (centavos: number) => (centavos / 100).toFixed(2);

/** De volta para centavos inteiros, numa linha só e de propósito. */
export const emCentavos = (numeric: string) => Math.round(Number(numeric) * 100);

export type PedidoParaCriar = {
  accountId: string;
  plano?: string | undefined;
  /** Em centavos inteiros. */
  verbaDeclarada: number;
  briefing: Record<string, unknown>;
  /** Em centavos inteiros, **já calculado no servidor**. */
  valor: number;
  pontosBase?: number | undefined;
  /** Em centavos inteiros. O crédito entra antes de qualquer cobrança nova. */
  saldoConsumido: number;
  /** O primeiro dia do mês do ciclo, `YYYY-MM-DD`. */
  competencia: string;
  venceEm: Date;
};

export type PedidoCriado = {
  pedidoId: string;
  cobrancaId: string;
  /** Em claro. É o handle que vai para o agente e, na fase do cartão, para o link. */
  referenciaPublica: string;
};

/**
 * Cria o pedido e a cobrança **numa transação só**.
 *
 * Duas escritas que não podem existir pela metade: um pedido sem cobrança é
 * alguém esperando pagar algo que não tem valor, e uma cobrança sem pedido é
 * dinheiro entrando sem saber para quê. É a mesma razão que fez
 * `concluirCadastro` ser uma transação só.
 */
export async function criarPedidoComCobranca(
  banco: Banco,
  pedido: PedidoParaCriar,
): Promise<PedidoCriado> {
  const referenciaPublica = sortearReferencia();

  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'criar pedido de campanha e cobrança da taxa' },
    async (tx) => {
      const [criado] = await tx
        .insert(pedidosDeCampanha)
        .values({
          accountId: pedido.accountId,
          ...(pedido.plano === undefined ? {} : { plano: pedido.plano }),
          verbaDeclarada: emNumeric(pedido.verbaDeclarada),
          briefing: pedido.briefing,
        })
        .returning({ id: pedidosDeCampanha.id });

      if (criado === undefined) throw new Error('o pedido de campanha não foi criado');

      const [cobranca] = await tx
        .insert(cobrancas)
        .values({
          accountId: pedido.accountId,
          pedidoId: criado.id,
          referenciaPublica,
          competencia: pedido.competencia,
          valor: emNumeric(pedido.valor),
          ...(pedido.pontosBase === undefined ? {} : { pontosBase: pedido.pontosBase }),
          saldoConsumido: emNumeric(pedido.saldoConsumido),
          venceEm: pedido.venceEm,
        })
        .returning({ id: cobrancas.id });

      if (cobranca === undefined) throw new Error('a cobrança não foi criada');

      return { pedidoId: criado.id, cobrancaId: cobranca.id, referenciaPublica };
    },
  );
}

/** Guarda o id do provedor depois de criar a cobrança lá. */
export async function anotarIdDoProvedor(
  banco: Banco,
  { cobrancaId, idNoProvedor }: { cobrancaId: string; idNoProvedor: string },
): Promise<void> {
  await comContexto(
    banco,
    { papel: 'sistema', motivo: 'anotar id da cobrança no provedor' },
    async (tx) => {
      await tx.update(cobrancas).set({ idNoProvedor }).where(eq(cobrancas.id, cobrancaId));
    },
  );
}

export type CobrancaLida = {
  id: string;
  accountId: string;
  pedidoId: string;
  referenciaPublica: string;
  /** Em centavos inteiros. */
  valor: number;
  pontosBase: number | null;
  saldoConsumido: number;
  competencia: string;
  estado: string;
  idNoProvedor: string | null;
  venceEm: Date;
  pagoEm: Date | null;
  lembradaEm: Date | null;
  criadoEm: Date;
  /** A verba declarada do pedido, em centavos. */
  verbaDeclarada: number;
  plano: string | null;
  /** O nome do negócio. O invariante manda nomeá-lo em toda ação com dinheiro. */
  negocio: string;
};

/**
 * Lê uma cobrança pela referência pública.
 *
 * **O contexto vem de quem chama, e nunca é inventado aqui.** No portal a
 * pessoa tem sessão, então o modal pergunta como `cliente` e a RLS faz o
 * escopo — referência de outra conta simplesmente não volta. O agente pergunta
 * como `sistema`, porque ele age fora de sessão.
 *
 * A janela estreita de `sistema` que o ADR-0018 descreve — resolver de quem é
 * a referência sem sessão nenhuma — **não é usada neste incremento**: ela
 * existe para a página de pagamento do cartão, que não há. Quando houver, o
 * padrão a copiar é o do webhook do WhatsApp, que troca de papel antes de
 * qualquer outra coisa e grava em `audit_log`.
 */
export async function cobrancaPorReferencia(
  banco: Banco,
  contexto: ContextoDeRequisicao,
  referenciaPublica: string,
): Promise<CobrancaLida | undefined> {
  return comContexto(banco, contexto, async (tx) => {
    const [linha] = await tx
      .select({
        c: cobrancas,
        verbaDeclarada: pedidosDeCampanha.verbaDeclarada,
        plano: pedidosDeCampanha.plano,
        negocio: accounts.nome,
      })
      .from(cobrancas)
      .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
      .innerJoin(accounts, eq(accounts.id, cobrancas.accountId))
      .where(eq(cobrancas.referenciaPublica, referenciaPublica))
      .limit(1);

    return linha === undefined ? undefined : montar(linha);
  });
}

function montar(linha: {
  c: typeof cobrancas.$inferSelect;
  verbaDeclarada: string;
  plano: string | null;
  negocio: string;
}): CobrancaLida {
  return {
    id: linha.c.id,
    accountId: linha.c.accountId,
    pedidoId: linha.c.pedidoId,
    referenciaPublica: linha.c.referenciaPublica,
    valor: emCentavos(linha.c.valor),
    pontosBase: linha.c.pontosBase,
    saldoConsumido: emCentavos(linha.c.saldoConsumido),
    competencia: linha.c.competencia,
    estado: linha.c.estado,
    idNoProvedor: linha.c.idNoProvedor,
    venceEm: linha.c.venceEm,
    pagoEm: linha.c.pagoEm,
    lembradaEm: linha.c.lembradaEm,
    criadoEm: linha.c.criadoEm,
    verbaDeclarada: emCentavos(linha.verbaDeclarada),
    plano: linha.plano,
    negocio: linha.negocio,
  };
}

/**
 * Registra um evento de webhook, e diz se ele é novo.
 *
 * `true` significa "nunca vi, siga". `false` significa reentrega — e aí quem
 * chama responde 200 e não faz mais nada.
 *
 * **A garantia é o `on conflict do nothing` com `returning`**, uma ida ao
 * banco que insere e responde no mesmo comando. Um `select` antes do `insert`
 * teria janela entre os dois, e duas entregas simultâneas passariam as duas —
 * que é exatamente o caso que a reentrega produz.
 */
export async function registrarEvento(
  banco: Banco,
  { idDoEvento, payload }: { idDoEvento: string; payload?: unknown },
): Promise<boolean> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'registrar evento de pagamento' },
    async (tx) => {
      const [linha] = await tx
        .insert(webhookEventos)
        .values({
          provedor: PROVEDOR,
          idDoEvento,
          ...(payload === undefined ? {} : { payload }),
        })
        .onConflictDoNothing()
        .returning({ idDoEvento: webhookEventos.idDoEvento });

      return linha !== undefined;
    },
  );
}

export async function marcarEventoProcessado(banco: Banco, idDoEvento: string): Promise<void> {
  await comContexto(
    banco,
    { papel: 'sistema', motivo: 'marcar evento de pagamento processado' },
    async (tx) => {
      await tx
        .update(webhookEventos)
        .set({ processadoEm: new Date() })
        .where(
          and(eq(webhookEventos.provedor, PROVEDOR), eq(webhookEventos.idDoEvento, idDoEvento)),
        );
    },
  );
}

/**
 * Marca a cobrança paga e o pedido pago, numa transação só.
 *
 * Devolve a cobrança quando **esta chamada** foi a que pagou, e `undefined`
 * quando ela já estava paga. É o `update … where estado = 'aberta' … returning`
 * que faz a distinção, e é ele que impede o aviso na conversa sair duas vezes
 * se o registro de evento falhar por algum motivo — duas camadas de
 * idempotência, porque dinheiro é o lugar de ter duas.
 *
 * Recebe o `id_no_provedor`, não a referência pública: a referência é o que o
 * cliente tem na mão, e nenhum caminho que parta dele pode marcar pagamento.
 */
export async function marcarPaga(
  banco: Banco,
  { idNoProvedor, pagoEm }: { idNoProvedor: string; pagoEm: Date },
): Promise<CobrancaLida | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'confirmar pagamento' }, async (tx) => {
    const [paga] = await tx
      .update(cobrancas)
      .set({ estado: 'paga', pagoEm })
      .where(and(eq(cobrancas.idNoProvedor, idNoProvedor), eq(cobrancas.estado, 'aberta')))
      .returning({ id: cobrancas.id, pedidoId: cobrancas.pedidoId });

    if (paga === undefined) return undefined;

    await tx
      .update(pedidosDeCampanha)
      .set({ estado: 'pago', atualizadoEm: new Date() })
      .where(eq(pedidosDeCampanha.id, paga.pedidoId));

    const [linha] = await tx
      .select({
        c: cobrancas,
        verbaDeclarada: pedidosDeCampanha.verbaDeclarada,
        plano: pedidosDeCampanha.plano,
        negocio: accounts.nome,
      })
      .from(cobrancas)
      .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
      .innerJoin(accounts, eq(accounts.id, cobrancas.accountId))
      .where(eq(cobrancas.id, paga.id))
      .limit(1);

    return linha === undefined ? undefined : montar(linha);
  });
}

/** Marca o lembrete como mandado. `where lembrada_em is null` evita o segundo. */
export async function marcarLembrada(banco: Banco, cobrancaId: string): Promise<boolean> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'marcar lembrete de cobrança enviado' },
    async (tx) => {
      const [linha] = await tx
        .update(cobrancas)
        .set({ lembradaEm: new Date() })
        .where(and(eq(cobrancas.id, cobrancaId), isNull(cobrancas.lembradaEm)))
        .returning({ id: cobrancas.id });

      return linha !== undefined;
    },
  );
}

/**
 * Expira as cobranças abertas cujo prazo passou.
 *
 * `cron`, e não cálculo em tempo de leitura: é a mesma exigência que o ROADMAP
 * faz para a expiração do crédito de verba. O que a leitura faz é não revelar
 * uma cobrança fora do prazo (`podeSerLida`), e isso é independente de o cron
 * ter rodado — a porta não espera pelo agendamento para fechar.
 */
export async function expirarVencidas(banco: Banco, agora: Date): Promise<number> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'expirar cobranças vencidas' },
    async (tx) => {
      const linhas = await tx
        .update(cobrancas)
        .set({ estado: 'vencida' })
        .where(and(eq(cobrancas.estado, 'aberta'), lte(cobrancas.venceEm, agora)))
        .returning({ id: cobrancas.id });

      return linhas.length;
    },
  );
}

/** As cobranças abertas que já passaram do minuto do lembrete e não foram lembradas. */
export async function cobrancasParaLembrar(
  banco: Banco,
  { lembrarApos }: { lembrarApos: Date },
): Promise<CobrancaLida[]> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'listar cobranças para lembrar' },
    async (tx) => {
      const linhas = await tx
        .select({
          c: cobrancas,
          verbaDeclarada: pedidosDeCampanha.verbaDeclarada,
          plano: pedidosDeCampanha.plano,
          negocio: accounts.nome,
        })
        .from(cobrancas)
        .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
        .innerJoin(accounts, eq(accounts.id, cobrancas.accountId))
        .where(
          and(
            eq(cobrancas.estado, 'aberta'),
            isNull(cobrancas.lembradaEm),
            lte(cobrancas.criadoEm, lembrarApos),
            sql`${cobrancas.venceEm} > now()`,
          ),
        );

      return linhas.map(montar);
    },
  );
}

/** Devolve a taxa: estado para `reembolsada` nos dois lados (ADR-0009 §6). */
export async function marcarReembolsada(banco: Banco, cobrancaId: string): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'reembolsar taxa' }, async (tx) => {
    const [linha] = await tx
      .update(cobrancas)
      .set({ estado: 'reembolsada' })
      .where(eq(cobrancas.id, cobrancaId))
      .returning({ pedidoId: cobrancas.pedidoId });

    if (linha === undefined) return;

    await tx
      .update(pedidosDeCampanha)
      .set({ estado: 'reembolsado', atualizadoEm: new Date() })
      .where(eq(pedidosDeCampanha.id, linha.pedidoId));
  });
}
