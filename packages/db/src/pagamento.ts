import { randomBytes } from 'node:crypto';
import { and, asc, desc, eq, gt, inArray, isNull, lt, lte, sql } from 'drizzle-orm';
import type { Banco } from './client';
import { comContexto, type BancoComContexto, type ContextoDeRequisicao } from './contexto';
import {
  accounts,
  clientesNoProvedor,
  cobrancas,
  contatos,
  creditosDeVerba,
  pedidosDeCampanha,
  propostasDeCampanha,
  users,
  usuariosContas,
  webhookEventos,
} from './schema/index';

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
  /** A proposta que o SIM aceitou. Ausente no pedido feito pelo portal. */
  propostaId?: string | undefined;
  /**
   * Em centavos. O total de verba sem taxa que o ciclo gerou, segundo o
   * `calcularCobranca` desta cobrança — o total, não um incremento.
   */
  verbaGeradaNoCiclo?: number | undefined;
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
          ...(pedido.propostaId === undefined ? {} : { propostaId: pedido.propostaId }),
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
          verbaGeradaNoCiclo: emNumeric(pedido.verbaGeradaNoCiclo ?? 0),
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
  /** A proposta do SIM que este pagamento sobe. Nulo no pedido do portal. */
  propostaId: string | null;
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
        propostaId: pedidosDeCampanha.propostaId,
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
  propostaId: string | null;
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
    propostaId: linha.propostaId,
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
 *
 * Na mesma transação, a verba sem taxa: o crédito do ciclo é apurado com o
 * total desta cobrança, e o que ela consumiu sai dos créditos que vencem
 * primeiro (`acertarCreditos`).
 */
export async function marcarPaga(
  banco: Banco,
  { idNoProvedor, pagoEm }: { idNoProvedor: string; pagoEm: Date },
): Promise<CobrancaLida | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'confirmar pagamento' }, (tx) =>
    pagarNaTransacao(
      tx,
      and(eq(cobrancas.idNoProvedor, idNoProvedor), eq(cobrancas.estado, 'aberta')),
      pagoEm,
    ),
  );
}

/**
 * A cobrança de zero, dada por paga pelo próprio sistema.
 *
 * Acontece quando a verba sem taxa ou a faixa retroativa cobrem o pedido
 * inteiro. Não há PIX, então não há webhook — e o invariante "campanha só sobe
 * por webhook" existe para que **nenhum caminho do cliente** marque dinheiro
 * como recebido. Aqui não há dinheiro: o zero foi calculado no servidor, e o
 * `where valor = 0` é o que impede esta função de pagar uma cobrança de
 * verdade.
 */
export async function confirmarCobrancaDeZero(
  banco: Banco,
  cobrancaId: string,
): Promise<CobrancaLida | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'confirmar cobrança coberta pela verba sem taxa' },
    (tx) =>
      pagarNaTransacao(
        tx,
        and(
          eq(cobrancas.id, cobrancaId),
          eq(cobrancas.estado, 'aberta'),
          eq(cobrancas.valor, '0.00'),
        ),
        new Date(),
      ),
  );
}

type Transacao = BancoComContexto;

async function pagarNaTransacao(
  tx: Transacao,
  onde: ReturnType<typeof and>,
  pagoEm: Date,
): Promise<CobrancaLida | undefined> {
  const [paga] = await tx
    .update(cobrancas)
    .set({ estado: 'paga', pagoEm })
    .where(onde)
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
      propostaId: pedidosDeCampanha.propostaId,
    })
    .from(cobrancas)
    .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
    .innerJoin(accounts, eq(accounts.id, cobrancas.accountId))
    .where(eq(cobrancas.id, paga.id))
    .limit(1);

  if (linha === undefined) return undefined;

  await acertarCreditos(tx, linha.c);
  return montar(linha);
}

/**
 * Os 90 dias da verba sem taxa contam da apuração, que é o fim do ciclo
 * (ADR-0009 §4): o total do mês muda a cada cobrança e só fecha quando o mês
 * fecha. Então a validade começa no primeiro dia do mês seguinte.
 */
export function validadeDoCredito(competencia: string): Date {
  const [ano, mes] = competencia.split('-').map(Number) as [number, number];
  // Meia-noite de Brasília do dia 1 do mês seguinte, mais 90 dias.
  const inicioDoSeguinte = new Date(Date.UTC(ano, mes, 1, 3, 0, 0));
  return new Date(inicioDoSeguinte.getTime() + 90 * 86_400_000);
}

/**
 * A verba sem taxa, acertada na mesma transação do pagamento.
 *
 * 1. **O crédito do ciclo é apurado** com o total que esta cobrança calculou.
 *    `calcularCobranca` devolve o total do ciclo, não um incremento, então o
 *    valor **substitui** o anterior — somar fabricava crédito do nada. Só
 *    vale o cálculo mais novo do ciclo: um pagamento atrasado de uma cobrança
 *    mais antiga não pode voltar o crédito para um total já superado.
 * 2. **O consumo sai dos créditos que vencem primeiro**, e nunca do crédito
 *    do próprio ciclo, que só vale a partir do mês seguinte.
 */
async function acertarCreditos(tx: Transacao, cobranca: typeof cobrancas.$inferSelect) {
  const [maisNova] = await tx
    .select({ id: cobrancas.id, verbaGerada: cobrancas.verbaGeradaNoCiclo })
    .from(cobrancas)
    .where(
      and(
        eq(cobrancas.accountId, cobranca.accountId),
        eq(cobrancas.competencia, cobranca.competencia),
        eq(cobrancas.estado, 'paga'),
      ),
    )
    .orderBy(desc(cobrancas.criadoEm))
    .limit(1);

  if (maisNova !== undefined && maisNova.id === cobranca.id) {
    await tx
      .insert(creditosDeVerba)
      .values({
        accountId: cobranca.accountId,
        competenciaOrigem: cobranca.competencia,
        valor: maisNova.verbaGerada,
        validoAte: validadeDoCredito(cobranca.competencia),
      })
      .onConflictDoUpdate({
        target: [creditosDeVerba.accountId, creditosDeVerba.competenciaOrigem],
        set: { valor: maisNova.verbaGerada, atualizadoEm: new Date() },
      });
  }

  let aConsumir = emCentavos(cobranca.saldoConsumido);
  if (aConsumir === 0) return;

  const disponiveis = await tx
    .select()
    .from(creditosDeVerba)
    .where(
      and(
        eq(creditosDeVerba.accountId, cobranca.accountId),
        lt(creditosDeVerba.competenciaOrigem, cobranca.competencia),
        gt(creditosDeVerba.validoAte, new Date()),
      ),
    )
    .orderBy(asc(creditosDeVerba.validoAte))
    .for('update');

  for (const credito of disponiveis) {
    if (aConsumir === 0) break;
    const livre = emCentavos(credito.valor) - emCentavos(credito.consumido);
    if (livre <= 0) continue;
    const usado = Math.min(livre, aConsumir);
    await tx
      .update(creditosDeVerba)
      .set({
        consumido: emNumeric(emCentavos(credito.consumido) + usado),
        atualizadoEm: new Date(),
      })
      .where(eq(creditosDeVerba.id, credito.id));
    aConsumir -= usado;
  }

  if (aConsumir > 0) {
    // Só acontece se duas cobranças disputarem o mesmo crédito. A regra de uma
    // cobrança aberta por conta (`cobrancaAbertaDaConta`) existe para que não.
    console.warn(
      `[pagamento] conta ${cobranca.accountId}: ${String(aConsumir)} centavos de verba sem taxa consumidos sem crédito disponível`,
    );
  }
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
export type CobrancaExpirada = { id: string; idNoProvedor: string | null };

export async function expirarVencidas(banco: Banco, agora: Date): Promise<CobrancaExpirada[]> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'expirar cobranças vencidas' },
    async (tx) => {
      const linhas = await tx
        .update(cobrancas)
        .set({ estado: 'vencida' })
        .where(and(eq(cobrancas.estado, 'aberta'), lte(cobrancas.venceEm, agora)))
        .returning({
          id: cobrancas.id,
          pedidoId: cobrancas.pedidoId,
          // Vai junto porque quem chama precisa **matar o QR no provedor**: o
          // prazo de trinta minutos é nosso, e o código do Asaas continua
          // pagável por mais de um ano se ninguém cancelar lá.
          idNoProvedor: cobrancas.idNoProvedor,
        });

      for (const vencida of linhas) {
        const [pedido] = await tx
          .update(pedidosDeCampanha)
          .set({ estado: 'cancelado', atualizadoEm: new Date() })
          .where(
            and(
              eq(pedidosDeCampanha.id, vencida.pedidoId),
              eq(pedidosDeCampanha.estado, 'aguardando_pagamento'),
            ),
          )
          .returning({
            propostaId: pedidosDeCampanha.propostaId,
            accountId: pedidosDeCampanha.accountId,
          });
        if (pedido?.propostaId !== null && pedido?.propostaId !== undefined) {
          await devolverPropostaAoSim(tx, pedido.propostaId, pedido.accountId, agora);
        }
      }

      return linhas.map((linha) => ({ id: linha.id, idNoProvedor: linha.idNoProvedor }));
    },
  );
}

/**
 * A cobrança pelo id do provedor, em qualquer estado.
 *
 * Existe para o caminho do **pagamento atrasado**: quando `marcarPaga` não
 * acha cobrança aberta, a pergunta seguinte é "não achou porque já estava
 * paga, ou porque já tinha vencido?" — e as duas respostas pedem coisas
 * opostas. A primeira é reentrega e não se faz nada; a segunda é dinheiro que
 * entrou para uma cobrança que não existe mais, e precisa voltar.
 */
export async function lerCobrancaPorProvedor(
  banco: Banco,
  idNoProvedor: string,
): Promise<CobrancaLida | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'ler cobrança pelo id do provedor' },
    async (tx) => {
      const [linha] = await tx
        .select({
          c: cobrancas,
          verbaDeclarada: pedidosDeCampanha.verbaDeclarada,
          plano: pedidosDeCampanha.plano,
          negocio: accounts.nome,
          propostaId: pedidosDeCampanha.propostaId,
        })
        .from(cobrancas)
        .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
        .innerJoin(accounts, eq(accounts.id, cobrancas.accountId))
        .where(eq(cobrancas.idNoProvedor, idNoProvedor))
        .limit(1);

      return linha === undefined ? undefined : montar(linha);
    },
  );
}

/**
 * Marca devolvida a cobrança que recebeu pagamento **fora do prazo**.
 *
 * Irmã de `marcarReembolsada`, e as duas precisam existir separadas: aquela
 * devolve a taxa de uma cobrança **paga** (ADR-0009 §6) e desfaz os créditos
 * que o pagamento consumiu; esta trata o oposto — dinheiro que chegou para
 * uma cobrança que já tinha vencido, e que por isso nunca consumiu crédito
 * nenhum. Juntar as duas num `where` mais largo seria permitir que o caminho
 * do atraso apagasse um pagamento bom.
 *
 * **Só sai de `vencida` ou `cancelada`**, e é esse `where` que torna a função
 * incapaz de apagar um pagamento legítimo: cobrança `paga` não entra aqui, em
 * nenhuma ordem de chamada.
 *
 * Devolve a cobrança quando **esta chamada** foi a que marcou, como
 * `marcarPaga` — a mesma segunda camada de idempotência, pela mesma razão: o
 * aviso ao cliente e a devolução não podem sair duas vezes.
 */
export async function devolverPagamentoForaDoPrazo(
  banco: Banco,
  idNoProvedor: string,
): Promise<CobrancaLida | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'devolver pagamento fora do prazo' },
    async (tx) => {
      const [linha] = await tx
        .update(cobrancas)
        .set({ estado: 'reembolsada' })
        .where(
          and(
            eq(cobrancas.idNoProvedor, idNoProvedor),
            inArray(cobrancas.estado, ['vencida', 'cancelada']),
          ),
        )
        .returning({ id: cobrancas.id });

      if (linha === undefined) return undefined;
      return lerCobrancaNaTransacao(tx, linha.id);
    },
  );
}

/** A mesma leitura de `lerCobrancaPorProvedor`, por id, dentro de uma transação. */
async function lerCobrancaNaTransacao(
  tx: Transacao,
  cobrancaId: string,
): Promise<CobrancaLida | undefined> {
  const [linha] = await tx
    .select({
      c: cobrancas,
      verbaDeclarada: pedidosDeCampanha.verbaDeclarada,
      plano: pedidosDeCampanha.plano,
      negocio: accounts.nome,
      propostaId: pedidosDeCampanha.propostaId,
    })
    .from(cobrancas)
    .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
    .innerJoin(accounts, eq(accounts.id, cobrancas.accountId))
    .where(eq(cobrancas.id, cobrancaId))
    .limit(1);

  return linha === undefined ? undefined : montar(linha);
}

/**
 * O PIX venceu: a proposta volta a esperar o SIM, se ainda puder.
 *
 * O lembrete do minuto 20 promete "depois disso eu gero outro" (ADR-0018 §6),
 * e é isto que cumpre: um SIM novo gera cobrança nova. A proposta só volta a
 * `pendente` se ela mesma não venceu e se o negócio não tem outra pendente —
 * o índice de uma pendente por conta recusaria a segunda.
 */
async function devolverPropostaAoSim(
  tx: Transacao,
  propostaId: string,
  accountId: string,
  agora: Date,
) {
  const [outra] = await tx
    .select({ id: propostasDeCampanha.id })
    .from(propostasDeCampanha)
    .where(
      and(eq(propostasDeCampanha.accountId, accountId), eq(propostasDeCampanha.estado, 'pendente')),
    )
    .limit(1);

  const [proposta] = await tx
    .select({ expiraEm: propostasDeCampanha.expiraEm })
    .from(propostasDeCampanha)
    .where(eq(propostasDeCampanha.id, propostaId))
    .limit(1);

  const podeVoltar = outra === undefined && proposta !== undefined && proposta.expiraEm > agora;

  await tx
    .update(propostasDeCampanha)
    .set({ estado: podeVoltar ? 'pendente' : 'vencida' })
    .where(
      and(
        eq(propostasDeCampanha.id, propostaId),
        eq(propostasDeCampanha.estado, 'aguardando_pagamento'),
      ),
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
          propostaId: pedidosDeCampanha.propostaId,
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

/**
 * Devolve a taxa: estado para `reembolsada` nos dois lados (ADR-0009 §6).
 *
 * Só a cobrança **paga** é reembolsada — devolver o que não entrou é dar
 * dinheiro. E a verba sem taxa volta ao estado de antes do pagamento, na mesma
 * transação: o que esta cobrança consumiu é restituído aos créditos, e o
 * crédito do ciclo é apurado de novo sem ela.
 */
export async function marcarReembolsada(
  banco: Banco,
  cobrancaId: string,
): Promise<CobrancaLida | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'reembolsar taxa' }, async (tx) => {
    const [linha] = await tx
      .update(cobrancas)
      .set({ estado: 'reembolsada' })
      .where(and(eq(cobrancas.id, cobrancaId), eq(cobrancas.estado, 'paga')))
      .returning();

    if (linha === undefined) return undefined;

    await tx
      .update(pedidosDeCampanha)
      .set({ estado: 'reembolsado', atualizadoEm: new Date() })
      .where(eq(pedidosDeCampanha.id, linha.pedidoId));

    await desfazerCreditos(tx, linha);

    const [lida] = await tx
      .select({
        c: cobrancas,
        verbaDeclarada: pedidosDeCampanha.verbaDeclarada,
        plano: pedidosDeCampanha.plano,
        negocio: accounts.nome,
        propostaId: pedidosDeCampanha.propostaId,
      })
      .from(cobrancas)
      .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
      .innerJoin(accounts, eq(accounts.id, cobrancas.accountId))
      .where(eq(cobrancas.id, cobrancaId))
      .limit(1);
    return lida === undefined ? undefined : montar(lida);
  });
}

/**
 * O contrário de `acertarCreditos`, para a cobrança devolvida.
 *
 * 1. O consumo volta aos créditos, começando pelo que vence por último — o
 *    inverso da ordem em que saiu. O crédito vencido não recebe nada de volta:
 *    a validade é da verba, não do pagamento.
 * 2. O crédito do ciclo é apurado de novo pela cobrança paga mais nova que
 *    restou — ou zera, se não restou nenhuma.
 */
async function desfazerCreditos(tx: Transacao, cobranca: typeof cobrancas.$inferSelect) {
  let aDevolver = emCentavos(cobranca.saldoConsumido);
  if (aDevolver > 0) {
    const creditos = await tx
      .select()
      .from(creditosDeVerba)
      .where(
        and(
          eq(creditosDeVerba.accountId, cobranca.accountId),
          lt(creditosDeVerba.competenciaOrigem, cobranca.competencia),
          gt(creditosDeVerba.validoAte, new Date()),
        ),
      )
      .orderBy(desc(creditosDeVerba.validoAte))
      .for('update');

    for (const credito of creditos) {
      if (aDevolver === 0) break;
      const usado = emCentavos(credito.consumido);
      if (usado <= 0) continue;
      const volta = Math.min(usado, aDevolver);
      await tx
        .update(creditosDeVerba)
        .set({ consumido: emNumeric(usado - volta), atualizadoEm: new Date() })
        .where(eq(creditosDeVerba.id, credito.id));
      aDevolver -= volta;
    }
  }

  const [restante] = await tx
    .select({ verbaGerada: cobrancas.verbaGeradaNoCiclo })
    .from(cobrancas)
    .where(
      and(
        eq(cobrancas.accountId, cobranca.accountId),
        eq(cobrancas.competencia, cobranca.competencia),
        eq(cobrancas.estado, 'paga'),
      ),
    )
    .orderBy(desc(cobrancas.criadoEm))
    .limit(1);

  await tx
    .update(creditosDeVerba)
    .set({ valor: restante?.verbaGerada ?? '0.00', atualizadoEm: new Date() })
    .where(
      and(
        eq(creditosDeVerba.accountId, cobranca.accountId),
        eq(creditosDeVerba.competenciaOrigem, cobranca.competencia),
      ),
    );
}

/**
 * Cancela a cobrança que não chegou ao provedor.
 *
 * Acontece quando o Asaas recusa a criação: do nosso lado existe a linha, do
 * lado de lá não existe nada para pagar. Sem cancelar, ela seguraria a regra
 * de uma cobrança aberta por conta por 30 minutos sem ninguém poder pagá-la.
 * O `id_no_provedor is null` é o que impede cancelar uma cobrança pagável.
 */
export async function cancelarCobrancaSemProvedor(
  banco: Banco,
  cobrancaId: string,
): Promise<boolean> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'cancelar cobrança que não chegou ao provedor' },
    async (tx) => {
      const [linha] = await tx
        .update(cobrancas)
        .set({ estado: 'cancelada' })
        .where(
          and(
            eq(cobrancas.id, cobrancaId),
            eq(cobrancas.estado, 'aberta'),
            isNull(cobrancas.idNoProvedor),
          ),
        )
        .returning({ pedidoId: cobrancas.pedidoId });
      if (linha === undefined) return false;
      await tx
        .update(pedidosDeCampanha)
        .set({ estado: 'cancelado', atualizadoEm: new Date() })
        .where(eq(pedidosDeCampanha.id, linha.pedidoId));
      return true;
    },
  );
}

/* ─────────────────────────── O ciclo, do banco ─────────────────────────── */

/**
 * O mês calendário do ciclo, em Brasília, como `YYYY-MM-01`.
 *
 * O ciclo é o mês de quem paga (ADR-0009 §3). O servidor roda em UTC, e às
 * 22h do dia 31 em Brasília já é dia 1 em UTC: sem o fuso, o último PIX do mês
 * entraria no ciclo seguinte e a faixa do mês certo nunca o veria.
 */
export function competenciaDe(agora: Date): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(agora);
  const ano = partes.find((p) => p.type === 'year')?.value ?? '1970';
  const mes = partes.find((p) => p.type === 'month')?.value ?? '01';
  return `${ano}-${mes}-01`;
}

/** O estado do ciclo, no formato que `calcularCobranca` lê. Tudo em centavos. */
export type EstadoDoCiclo = {
  competencia: string;
  /** Verba declarada e paga no ciclo, menos a parte que veio da verba sem taxa. */
  acumuladoTaxavel: number;
  /** Verba sem taxa consumida no ciclo. */
  saldoConsumido: number;
  /** Taxa já paga no ciclo. */
  jaPago: number;
  /** O total de verba sem taxa que o ciclo já gerou, pelo cálculo mais novo. */
  verbaGeradaNoCiclo: number;
  /**
   * A verba sem taxa dentro da validade, **incluindo** a do próprio ciclo —
   * é `calcularCobranca` quem desconta a do ciclo corrente, e o contrato dele
   * pede o total.
   */
  saldoDisponivel: number;
  /** A data em que vence a verba sem taxa mais antiga ainda livre, para a tela mostrar. */
  saldoValidoAte: Date | undefined;
};

/**
 * O ciclo da conta, lido das cobranças pagas e dos créditos.
 *
 * **Só o que foi pago conta.** Cobrança aberta, vencida ou reembolsada não
 * entra na faixa: contar o que não foi pago daria desconto por intenção.
 */
export async function estadoDoCiclo(
  banco: Banco,
  accountId: string,
  agora: Date = new Date(),
): Promise<EstadoDoCiclo> {
  const competencia = competenciaDe(agora);

  return comContexto(banco, { papel: 'sistema', motivo: 'ler o ciclo da taxa' }, async (tx) => {
    const [somas] = await tx
      .select({
        taxavel: sql<string>`coalesce(sum(${pedidosDeCampanha.verbaDeclarada} - ${cobrancas.saldoConsumido}), 0)`,
        consumido: sql<string>`coalesce(sum(${cobrancas.saldoConsumido}), 0)`,
        pago: sql<string>`coalesce(sum(${cobrancas.valor}), 0)`,
      })
      .from(cobrancas)
      .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
      .where(
        and(
          eq(cobrancas.accountId, accountId),
          eq(cobrancas.competencia, competencia),
          eq(cobrancas.estado, 'paga'),
        ),
      );

    const [maisNova] = await tx
      .select({ verbaGerada: cobrancas.verbaGeradaNoCiclo })
      .from(cobrancas)
      .where(
        and(
          eq(cobrancas.accountId, accountId),
          eq(cobrancas.competencia, competencia),
          eq(cobrancas.estado, 'paga'),
        ),
      )
      .orderBy(desc(cobrancas.criadoEm))
      .limit(1);

    const creditos = await tx
      .select()
      .from(creditosDeVerba)
      .where(and(eq(creditosDeVerba.accountId, accountId), gt(creditosDeVerba.validoAte, agora)))
      .orderBy(asc(creditosDeVerba.validoAte));

    let saldoDisponivel = 0;
    let saldoValidoAte: Date | undefined;
    for (const credito of creditos) {
      const livre = emCentavos(credito.valor) - emCentavos(credito.consumido);
      if (livre <= 0) continue;
      saldoDisponivel += livre;
      // A validade que a tela mostra é a do crédito de ciclo anterior — o do
      // ciclo corrente ainda não vale.
      if (saldoValidoAte === undefined && credito.competenciaOrigem < competencia) {
        saldoValidoAte = credito.validoAte;
      }
    }

    return {
      competencia,
      acumuladoTaxavel: emCentavos(somas?.taxavel ?? '0'),
      saldoConsumido: emCentavos(somas?.consumido ?? '0'),
      jaPago: emCentavos(somas?.pago ?? '0'),
      verbaGeradaNoCiclo: emCentavos(maisNova?.verbaGerada ?? '0'),
      saldoDisponivel,
      saldoValidoAte,
    };
  });
}

/**
 * A cobrança ainda aberta e dentro do prazo, se a conta tiver uma.
 *
 * **Uma aberta por vez.** Duas cobranças abertas no mesmo ciclo são calculadas
 * contra o mesmo estado — cada uma como se a outra não existisse —, e a faixa
 * que as duas juntas alcançariam não aparece em nenhuma. Esperar a primeira
 * pagar ou vencer (30 minutos) é o que mantém a faixa certa.
 */
export async function cobrancaAbertaDaConta(
  banco: Banco,
  accountId: string,
): Promise<CobrancaLida | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'procurar cobrança aberta da conta' },
    async (tx) => {
      const [linha] = await tx
        .select({
          c: cobrancas,
          verbaDeclarada: pedidosDeCampanha.verbaDeclarada,
          plano: pedidosDeCampanha.plano,
          negocio: accounts.nome,
          propostaId: pedidosDeCampanha.propostaId,
        })
        .from(cobrancas)
        .innerJoin(pedidosDeCampanha, eq(pedidosDeCampanha.id, cobrancas.pedidoId))
        .innerJoin(accounts, eq(accounts.id, cobrancas.accountId))
        .where(
          and(
            eq(cobrancas.accountId, accountId),
            eq(cobrancas.estado, 'aberta'),
            gt(cobrancas.venceEm, new Date()),
          ),
        )
        .orderBy(desc(cobrancas.criadoEm))
        .limit(1);
      return linha === undefined ? undefined : montar(linha);
    },
  );
}

/* ───────────────────────── O cliente no provedor ───────────────────────── */

/** O `customer` do Asaas desta conta, se já existir. */
export async function clienteNoProvedorDa(
  banco: Banco,
  accountId: string,
): Promise<string | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'ler o cliente da conta no provedor' },
    async (tx) => {
      const [linha] = await tx
        .select({ id: clientesNoProvedor.idNoProvedor })
        .from(clientesNoProvedor)
        .where(eq(clientesNoProvedor.accountId, accountId))
        .limit(1);
      return linha?.id;
    },
  );
}

/**
 * Guarda o `customer` criado no provedor.
 *
 * Devolve o que ficou gravado: se dois pagamentos da mesma conta criarem o
 * cliente ao mesmo tempo, o primeiro vence, e o segundo usa o dele — o que
 * sobra no Asaas é um cliente sem cobrança, inofensivo.
 */
export async function gravarClienteNoProvedor(
  banco: Banco,
  { accountId, idNoProvedor }: { accountId: string; idNoProvedor: string },
): Promise<string> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'gravar o cliente da conta no provedor' },
    async (tx) => {
      await tx
        .insert(clientesNoProvedor)
        .values({ accountId, idNoProvedor })
        .onConflictDoNothing({ target: clientesNoProvedor.accountId });
      const [linha] = await tx
        .select({ id: clientesNoProvedor.idNoProvedor })
        .from(clientesNoProvedor)
        .where(eq(clientesNoProvedor.accountId, accountId))
        .limit(1);
      if (linha === undefined) throw new Error('o cliente no provedor não foi gravado');
      return linha.id;
    },
  );
}

/** Quem paga: o que o Asaas exige para criar o cliente da conta. */
export type Pagador = {
  nome: string;
  email: string;
  /** Só dígitos: CPF ou CNPJ, do cadastro. */
  cpfCnpj: string;
  /** E.164, quando houver. */
  telefone: string | undefined;
  negocio: string;
};

/**
 * Os dados de quem paga pela conta.
 *
 * Com `contatoId`, é a pessoa que respondeu SIM — é ela quem está pagando.
 * Sem ele, o primeiro usuário ligado à conta. **Sem documento, não há
 * pagador**: o cadastro exige CPF ou CNPJ desde 11/10/2026, e o Asaas não
 * cria cliente sem ele.
 */
export async function pagadorDaConta(
  banco: Banco,
  accountId: string,
  contatoId?: string,
): Promise<Pagador | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'ler os dados de quem paga a taxa' },
    async (tx) => {
      const linhas = await tx
        .select({
          userId: users.id,
          nome: users.nome,
          email: users.email,
          cpfCnpj: users.cpfCnpj,
          negocio: accounts.nome,
          contatoId: contatos.id,
          telefone: contatos.telefone,
          criadoEm: usuariosContas.criadoEm,
        })
        .from(usuariosContas)
        .innerJoin(users, eq(users.id, usuariosContas.userId))
        .innerJoin(accounts, eq(accounts.id, usuariosContas.accountId))
        .leftJoin(contatos, eq(contatos.userId, users.id))
        .where(eq(usuariosContas.accountId, accountId))
        .orderBy(asc(usuariosContas.criadoEm));

      const escolhido =
        (contatoId === undefined ? undefined : linhas.find((l) => l.contatoId === contatoId)) ??
        linhas[0];
      if (escolhido === undefined) return undefined;

      const documento = (escolhido.cpfCnpj ?? '').replace(/\D/g, '');
      if (documento === '') return undefined;

      return {
        nome: escolhido.nome,
        email: escolhido.email,
        cpfCnpj: documento,
        telefone: escolhido.telefone ?? undefined,
        negocio: escolhido.negocio,
      };
    },
  );
}
