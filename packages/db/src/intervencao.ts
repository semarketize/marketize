import { and, desc, eq, isNotNull, lte, sql } from 'drizzle-orm';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto } from './contexto';
import type { Operador } from './acesso-operador';
import { competenciaDe, validadeDoCredito } from './pagamento';
import {
  campanhas,
  cobrancas,
  conexoesMeta,
  creditosDeVerba,
  propostasDeCampanha,
} from './schema/index';

/**
 * O que o operador faz **na** conta de um cliente: parar campanha, mexer em
 * dinheiro, olhar a conexão com a Meta.
 *
 * Separado de `suporte.ts` porque a natureza é outra. Lá o operador destrava
 * caminho — reenvia código, corrige cadastro, responde mensagem —, e nada
 * daquilo move dinheiro nem toca a plataforma. Aqui tudo move.
 *
 * **Toda função escreve e audita na mesma transação**, e as de dinheiro
 * exigem `admin` — mas quem exige é o motor, na borda. Este módulo executa;
 * ele não decide quem pode.
 */

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}

// ---------------------------------------------------------------------------
// Campanha
// ---------------------------------------------------------------------------

export type CampanhaParaOperador = {
  id: string;
  estado: 'subindo' | 'no_ar' | 'falhou' | 'pausada';
  contaDeAnuncioId: string;
  idNaMeta: string | undefined;
  verbaTotalCentavos: number;
  inicio: Date;
  termino: Date;
  /** O que a Meta devolveu quando falhou. Vazio quando não falhou. */
  erro: string | null;
  /** Até onde a subida chegou, para saber o que já existe lá e o que não. */
  progresso: Record<string, unknown>;
  criadaEm: Date;
};

/**
 * As campanhas da conta, **com o erro e o progresso** — que é o que o cliente
 * não vê e o operador precisa.
 *
 * Roda como `sistema` e audita como o operador, pelo mesmo motivo de
 * `suporte.ts`: a leitura não é a parte perigosa, e é a tela de conta que já
 * registrou `operador.leu_conta` ao abrir. O que entra na trilha aqui é a
 * **intervenção**, não a leitura.
 */
export async function campanhasParaOperador(
  banco: Banco,
  accountId: string,
): Promise<CampanhaParaOperador[]> {
  return comContexto(banco, { papel: 'sistema', motivo: 'campanhas no painel' }, async (tx) => {
    const linhas = await tx
      .select()
      .from(campanhas)
      .where(eq(campanhas.accountId, accountId))
      .orderBy(desc(campanhas.criadaEm));

    return linhas.map((linha) => {
      const progresso = (linha.progresso ?? {}) as Record<string, unknown>;
      const idNaMeta = progresso['campanhaId'];
      return {
        id: linha.id,
        estado: linha.estado as CampanhaParaOperador['estado'],
        contaDeAnuncioId: linha.contaDeAnuncioId,
        idNaMeta: typeof idNaMeta === 'string' ? idNaMeta : undefined,
        verbaTotalCentavos: linha.verbaTotalCentavos,
        inicio: linha.inicio,
        termino: linha.termino,
        erro: linha.erro,
        progresso,
        criadaEm: linha.criadaEm,
      };
    });
  });
}

/**
 * Registra que o operador parou ou religou uma campanha.
 *
 * **Só o lado do banco.** Quem chama a Meta é a borda, e a ordem importa: a
 * plataforma primeiro, o banco depois. Gravar `pausada` sem a Meta ter
 * aceitado faria o painel dizer que a campanha parou enquanto ela continua
 * gastando — que é a única coisa pior que não conseguir pausar.
 */
export async function registrarEstadoDaCampanha(
  banco: Banco,
  operador: Operador,
  {
    campanhaId,
    accountId,
    estado,
    motivo,
  }: {
    campanhaId: string;
    accountId: string;
    estado: 'no_ar' | 'pausada';
    motivo: string;
  },
): Promise<boolean> {
  if (motivo.trim() === '') throw new Error('mexer na campanha exige motivo escrito');

  return comContexto(banco, { papel: 'sistema', motivo: 'intervenção na campanha' }, async (tx) => {
    const [linha] = await tx
      .update(campanhas)
      .set({ estado, atualizadaEm: new Date() })
      .where(and(eq(campanhas.id, campanhaId), eq(campanhas.accountId, accountId)))
      .returning({ id: campanhas.id });

    if (linha === undefined) return false;

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: estado === 'pausada' ? 'operador.pausou_campanha' : 'operador.retomou_campanha',
      alvo: { tipo: 'campanha', id: campanhaId },
      accountId,
      metadata: { motivo: motivo.trim() },
    });

    return true;
  });
}

/** A proposta pendente da conta, quando há uma esperando SIM. */
export async function propostaPendenteParaOperador(
  banco: Banco,
  accountId: string,
): Promise<{ id: string; resumo: string; expiraEm: Date; criadaEm: Date } | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'proposta no painel' }, async (tx) => {
    const [linha] = await tx
      .select({
        id: propostasDeCampanha.id,
        resumo: propostasDeCampanha.resumo,
        expiraEm: propostasDeCampanha.expiraEm,
        criadaEm: propostasDeCampanha.criadaEm,
      })
      .from(propostasDeCampanha)
      .where(
        and(
          eq(propostasDeCampanha.accountId, accountId),
          eq(propostasDeCampanha.estado, 'pendente'),
        ),
      )
      .limit(1);
    return linha;
  });
}

/**
 * Cancela a proposta pendente.
 *
 * Vira `substituida` e não um estado novo: é o que a conversa já usa quando
 * uma proposta é trocada por outra, e o SIM passa a não achar nada pendente.
 * Um estado só para "o operador cancelou" seria um estado a mais para o worker
 * aprender a ignorar.
 */
export async function cancelarProposta(
  banco: Banco,
  operador: Operador,
  { accountId, motivo }: { accountId: string; motivo: string },
): Promise<boolean> {
  if (motivo.trim() === '') throw new Error('cancelar a proposta exige motivo escrito');

  return comContexto(banco, { papel: 'sistema', motivo: 'cancelar proposta' }, async (tx) => {
    const [linha] = await tx
      .update(propostasDeCampanha)
      .set({ estado: 'substituida', respondidaEm: new Date() })
      .where(
        and(
          eq(propostasDeCampanha.accountId, accountId),
          eq(propostasDeCampanha.estado, 'pendente'),
        ),
      )
      .returning({ id: propostasDeCampanha.id });

    if (linha === undefined) return false;

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.cancelou_proposta',
      alvo: { tipo: 'campanha', id: linha.id },
      accountId,
      metadata: { motivo: motivo.trim() },
    });

    return true;
  });
}

// ---------------------------------------------------------------------------
// Dinheiro
// ---------------------------------------------------------------------------

/**
 * **As três funções de dinheiro conferem o papel por dentro.**
 *
 * O motor já recusa na borda, e isto é a segunda tranca — pelo mesmo
 * argumento do invariante do ADR-0006 em `packages/core/src/autonomia`: uma
 * guarda que só existe num lugar é uma guarda que o próximo chamador esquece.
 * Pior que esquecer é a **assimetria**: `confirmarPagamentoAMao` conferia e as
 * outras duas não, e quem lesse o módulo não teria como saber quais se
 * protegem sozinhas.
 */
function exigirAdmin(operador: Operador, oQue: string): void {
  if (operador.papel !== 'admin') {
    throw new Error(`${oQue} exige papel de administrador`);
  }
}

/**
 * Lança verba sem taxa na conta.
 *
 * O crédito é **por ciclo de origem** e único nele (`um_credito_por_ciclo`),
 * então lançar duas vezes no mesmo mês soma ao que já existe em vez de criar
 * uma linha nova — que é o que o cálculo da taxa espera encontrar.
 *
 * A validade sai de `validadeDoCredito`: 90 dias a partir do primeiro dia do
 * mês seguinte (ADR-0009 §4). Inventar outra data aqui faria o painel criar
 * crédito que o cálculo não sabe consumir.
 */
export async function lancarCredito(
  banco: Banco,
  operador: Operador,
  {
    accountId,
    valorEmCentavos,
    motivo,
    agora = new Date(),
  }: { accountId: string; valorEmCentavos: number; motivo: string; agora?: Date },
): Promise<boolean> {
  exigirAdmin(operador, 'lançar crédito');
  if (motivo.trim() === '') throw new Error('lançar crédito exige motivo escrito');
  if (!Number.isInteger(valorEmCentavos) || valorEmCentavos <= 0) {
    throw new Error('o crédito tem de ser um valor inteiro de centavos, maior que zero');
  }

  const competencia = competenciaDe(agora);
  const emReais = (valorEmCentavos / 100).toFixed(2);

  return comContexto(banco, { papel: 'sistema', motivo: 'lançar crédito' }, async (tx) => {
    const [linha] = await tx
      .insert(creditosDeVerba)
      .values({
        accountId,
        competenciaOrigem: competencia,
        valor: emReais,
        validoAte: validadeDoCredito(competencia),
      })
      .onConflictDoUpdate({
        target: [creditosDeVerba.accountId, creditosDeVerba.competenciaOrigem],
        set: {
          valor: sql`${creditosDeVerba.valor} + ${emReais}::numeric`,
          atualizadoEm: new Date(),
        },
      })
      .returning({ id: creditosDeVerba.id });

    if (linha === undefined) return false;

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.lancou_credito',
      alvo: { tipo: 'credito', id: linha.id },
      accountId,
      metadata: { motivo: motivo.trim(), valorEmCentavos, competencia },
    });

    return true;
  });
}

/**
 * Registra que o operador confirmou um pagamento **à mão**.
 *
 * **Isto fura a confirmação pelo webhook, e por isso é a função mais vigiada
 * do módulo.** O invariante diz que campanha só vira `ativa` por webhook
 * server-side; ele continua valendo onde importa — nenhum caminho vindo do
 * cliente —, e o que o torna seguro aqui é a distinção nunca se perder:
 *
 *   - exige `admin`, conferido pelo motor antes de chegar aqui;
 *   - `id_no_provedor` **continua nulo**, então ninguém confunde esta cobrança
 *     com uma que o Asaas confirmou;
 *   - a trilha grava `operador.confirmou_pagamento`, que é uma ação diferente
 *     de qualquer coisa que o webhook escreve.
 *
 * Em outras palavras: o invariante passa a dizer "nunca por caminho vindo do
 * cliente", que é o que ele sempre quis dizer.
 */
export async function confirmarPagamentoAMao(
  banco: Banco,
  operador: Operador,
  { cobrancaId, accountId, motivo }: { cobrancaId: string; accountId: string; motivo: string },
): Promise<boolean> {
  exigirAdmin(operador, 'confirmar pagamento à mão');
  if (motivo.trim() === '') throw new Error('confirmar pagamento à mão exige motivo escrito');

  return comContexto(banco, { papel: 'sistema', motivo: 'confirmação manual' }, async (tx) => {
    const [linha] = await tx
      .update(cobrancas)
      .set({ estado: 'paga', pagoEm: new Date() })
      .where(
        and(
          eq(cobrancas.id, cobrancaId),
          eq(cobrancas.accountId, accountId),
          // Só cobrança aberta: confirmar uma paga seria sem efeito, e
          // confirmar uma reembolsada desfaria uma devolução em silêncio.
          eq(cobrancas.estado, 'aberta'),
        ),
      )
      .returning({ id: cobrancas.id, valor: cobrancas.valor });

    if (linha === undefined) return false;

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.confirmou_pagamento',
      alvo: { tipo: 'cobranca', id: cobrancaId },
      accountId,
      metadata: {
        motivo: motivo.trim(),
        valor: linha.valor,
        // Dito explicitamente, e não deduzido da ausência do webhook: quem ler
        // esta linha daqui a um ano não deveria precisar saber como o produto
        // funcionava para entender que não foi o Asaas que confirmou.
        confirmadoPor: 'operador',
      },
    });

    return true;
  });
}

/** Registra o estorno de uma taxa. A chamada ao provedor é da borda. */
export async function registrarEstorno(
  banco: Banco,
  operador: Operador,
  { cobrancaId, accountId, motivo }: { cobrancaId: string; accountId: string; motivo: string },
): Promise<boolean> {
  exigirAdmin(operador, 'estornar');
  if (motivo.trim() === '') throw new Error('estornar exige motivo escrito');

  return comContexto(banco, { papel: 'sistema', motivo: 'estorno pelo painel' }, async (tx) => {
    const [linha] = await tx
      .update(cobrancas)
      .set({ estado: 'reembolsada' })
      .where(
        and(
          eq(cobrancas.id, cobrancaId),
          eq(cobrancas.accountId, accountId),
          // Só o que foi pago volta. Estornar uma cobrança aberta seria
          // devolver dinheiro que nunca entrou.
          eq(cobrancas.estado, 'paga'),
        ),
      )
      .returning({ id: cobrancas.id, valor: cobrancas.valor });

    if (linha === undefined) return false;

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.estornou_taxa',
      alvo: { tipo: 'cobranca', id: cobrancaId },
      accountId,
      metadata: { motivo: motivo.trim(), valor: linha.valor },
    });

    return true;
  });
}

// ---------------------------------------------------------------------------
// A conexão com a Meta
// ---------------------------------------------------------------------------

export type ConexaoNoPainel = {
  contaDeAnuncioNome: string | null;
  contaDeAnuncioId: string | null;
  paginaNome: string | null;
  instagramUsuario: string | null;
  escopos: string[];
  tipoDeToken: string;
  expiraEm: Date | null;
  /** Nulo quando o token não vence (`SYSTEM_USER`) ou a data não é conhecida. */
  diasAteVencer: number | null;
  vencido: boolean;
  conectadaEm: Date;
};

/**
 * A conexão da conta como o painel a mostra — **sem o token, nem cifrado**.
 *
 * O ponto desta função é o vencimento. O token da Meta é de 60 dias,
 * `estender()` existe em `packages/ads` e nunca é chamado
 * (`tasks/todo.md:291`): quando vence, a campanha para de veicular e a tela do
 * cliente continua dizendo "Conectada" em JSX fixo. Dentro de 60 dias do beta
 * isso acontece com todo cliente que conectou, e hoje ninguém saberia.
 *
 * Saber que vai vencer é o mínimo. Renovar sozinho é trabalho do worker e
 * precisa de agendador, que não existe no projeto.
 */
export async function conexaoNoPainel(
  banco: Banco,
  accountId: string,
  agora: Date = new Date(),
): Promise<ConexaoNoPainel | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'conexão no painel' }, async (tx) => {
    const [linha] = await tx
      .select({
        contaDeAnuncioNome: conexoesMeta.contaDeAnuncioNome,
        contaDeAnuncioId: conexoesMeta.contaDeAnuncioId,
        paginaNome: conexoesMeta.paginaNome,
        instagramUsuario: conexoesMeta.instagramUsuario,
        escopos: conexoesMeta.escopos,
        tipoDeToken: conexoesMeta.tipoDeToken,
        tokenExpiraEm: conexoesMeta.tokenExpiraEm,
        conectadaEm: conexoesMeta.conectadaEm,
      })
      .from(conexoesMeta)
      .where(eq(conexoesMeta.accountId, accountId))
      .limit(1);

    if (linha === undefined) return undefined;

    const expiraEm = linha.tokenExpiraEm;
    const diasAteVencer =
      expiraEm === null ? null : Math.floor((expiraEm.getTime() - agora.getTime()) / 86_400_000);

    return {
      contaDeAnuncioNome: linha.contaDeAnuncioNome,
      contaDeAnuncioId: linha.contaDeAnuncioId,
      paginaNome: linha.paginaNome,
      instagramUsuario: linha.instagramUsuario,
      escopos: linha.escopos,
      tipoDeToken: linha.tipoDeToken,
      expiraEm,
      diasAteVencer,
      vencido: diasAteVencer !== null && diasAteVencer < 0,
      conectadaEm: linha.conectadaEm,
    };
  });
}

/** Menos que isto, o operador precisa saber antes de o cliente descobrir sozinho. */
export const DIAS_PARA_AVISAR_DO_TOKEN = 7;

/**
 * As conexões que vencem em breve, ou já venceram.
 *
 * Existe para o worker abrir exceção sem precisar de agendador: ele chama isto
 * no caminho que já percorre, e quem está perto de vencer vira item de fila.
 */
export async function conexoesVencendo(
  banco: Banco,
  agora: Date = new Date(),
): Promise<{ accountId: string; expiraEm: Date; diasAteVencer: number }[]> {
  const limite = new Date(agora.getTime() + DIAS_PARA_AVISAR_DO_TOKEN * 86_400_000);

  return comContexto(banco, { papel: 'sistema', motivo: 'tokens vencendo' }, async (tx) => {
    const linhas = await tx
      .select({ accountId: conexoesMeta.accountId, tokenExpiraEm: conexoesMeta.tokenExpiraEm })
      .from(conexoesMeta)
      .where(and(isNotNull(conexoesMeta.tokenExpiraEm), lte(conexoesMeta.tokenExpiraEm, limite)));

    return linhas
      .filter((l): l is { accountId: string; tokenExpiraEm: Date } => l.tokenExpiraEm !== null)
      .map((l) => ({
        accountId: l.accountId,
        expiraEm: l.tokenExpiraEm,
        diasAteVencer: Math.floor((l.tokenExpiraEm.getTime() - agora.getTime()) / 86_400_000),
      }));
  });
}
