import { and, asc, desc, eq, gt, isNull, lte, sql } from 'drizzle-orm';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto } from './contexto';
import type { Operador } from './acesso-operador';
import {
  atendimentoHumano,
  contatos,
  excecoes,
  controlesGlobais,
  users,
  type EstadoDaExcecao,
  type SeveridadeDaExcecao,
  type TipoDeExcecao,
} from './schema/index';

// Reexportados porque fazem parte do contrato deste módulo: `NovaExcecao.tipo`
// é um `TipoDeExcecao`, e quem monta uma exceção precisa do tipo sem ter de
// alcançar o namespace `schema`.
export {
  TIPOS_DE_EXCECAO,
  type EstadoDaExcecao,
  type SeveridadeDaExcecao,
  type TipoDeExcecao,
} from './schema/index';

/**
 * A operação: a caixa de entrada, o interruptor geral e o atendimento humano
 * (migration 0010).
 *
 * **Toda função que escreve audita na mesma transação**, pelo mesmo motivo que
 * `acesso-operador.ts` existe: se o registro falhar, a escrita volta atrás. O
 * padrão é o de `definirControlesDaConta` — e aqui ele vale para treze ações em
 * vez de uma.
 *
 * O motor de autonomia (`@marketize/core/autonomia`) decide *se* pode; este
 * módulo faz. A separação é a do ADR-0010: quem decide não é quem executa.
 */

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}

// ---------------------------------------------------------------------------
// Exceções — a caixa de entrada
// ---------------------------------------------------------------------------

export type NovaExcecao = {
  /**
   * A identidade para não duplicar. Monte com o que distingue *esta* situação
   * desta conta — `campanha_falhou:<accountId>` para o que o sistema abre,
   * e algo que inclua o assunto quando o cliente pode abrir dois pedidos
   * diferentes do mesmo tipo.
   */
  chave: string;
  tipo: TipoDeExcecao;
  resumo: string;
  severidade?: SeveridadeDaExcecao;
  accountId?: string | undefined;
  contatoId?: string | undefined;
  detalhe?: Record<string, unknown>;
};

export type ExcecaoAberta = {
  id: string;
  novaAgora: boolean;
  vezes: number;
};

/**
 * Abre uma exceção, ou conta mais uma vez na que já está aberta.
 *
 * **A idempotência é do índice, não deste código.** `excecoes_uma_aberta_por_chave`
 * é um índice único parcial sobre `chave` onde `estado = 'aberta'`, e é ele que
 * resolve a corrida: dois webhooks da mesma falha chegando juntos disputam a
 * mesma linha, e o segundo cai no `on conflict`. Conferir antes com um `select`
 * seria uma checagem que a concorrência atravessa.
 *
 * O `detalhe` e o `resumo` passam a ser os da ocorrência **mais recente**: numa
 * caixa de entrada, o que interessa é o estado de agora, e `vezes` já diz que
 * houve antes. Exceção que foi resolvida e o problema voltou abre linha nova,
 * porque o índice parcial não a enxerga — e voltar depois de resolvido é
 * informação, não repetição.
 *
 * Roda como `sistema` porque quem abre quase sempre é o worker, sem ninguém
 * logado. A exceção que o operador abre à mão (`anotacao`) usa `anotar`.
 */
export async function abrirExcecao(banco: Banco, nova: NovaExcecao): Promise<ExcecaoAberta> {
  if (nova.accountId === undefined && nova.contatoId === undefined) {
    throw new Error('exceção precisa de conta ou de contato — sem um dos dois não tem dono');
  }

  return comContexto(banco, { papel: 'sistema', motivo: 'abrir exceção' }, async (tx) => {
    const agora = new Date();
    const [linha] = await tx
      .insert(excecoes)
      .values({
        chave: nova.chave,
        tipo: nova.tipo,
        resumo: nova.resumo,
        severidade: nova.severidade ?? 'media',
        accountId: nova.accountId ?? null,
        contatoId: nova.contatoId ?? null,
        detalhe: nova.detalhe ?? {},
      })
      .onConflictDoUpdate({
        target: excecoes.chave,
        targetWhere: eq(excecoes.estado, 'aberta'),
        set: {
          vezes: sql`${excecoes.vezes} + 1`,
          repetidaEm: agora,
          resumo: nova.resumo,
          detalhe: nova.detalhe ?? {},
          severidade: nova.severidade ?? 'media',
        },
      })
      .returning({ id: excecoes.id, vezes: excecoes.vezes, repetidaEm: excecoes.repetidaEm });

    if (linha === undefined) throw new Error('exceção não foi gravada');

    const novaAgora = linha.vezes === 1;

    // Só a primeira vez vai para a trilha. A repetição está contada em
    // `vezes`, e auditar cada uma encheria o log com a mesma linha — que é
    // precisamente o ruído que a idempotência existe para evitar.
    if (novaAgora) {
      await auditoriaEm(tx).registrar({
        ator: { tipo: 'sistema', origem: 'worker' },
        acao: 'excecao.aberta',
        alvo: { tipo: 'excecao', id: linha.id },
        ...(nova.accountId === undefined ? {} : { accountId: nova.accountId }),
        metadata: { tipo: nova.tipo, chave: nova.chave, severidade: nova.severidade ?? 'media' },
      });
    }

    return { id: linha.id, novaAgora, vezes: linha.vezes };
  });
}

export type ItemDaFila = {
  id: string;
  chave: string;
  tipo: TipoDeExcecao;
  severidade: SeveridadeDaExcecao;
  resumo: string;
  detalhe: Record<string, unknown>;
  estado: EstadoDaExcecao;
  vezes: number;
  abertaEm: Date;
  repetidaEm: Date | null;
  accountId: string | null;
  contatoId: string | null;
};

/**
 * A fila, da mais antiga para a mais nova.
 *
 * Nessa ordem porque quem está esperando mais é quem está mais perto de furar
 * a promessa de resposta (ADR-0007 §6). Ordenar pela mais recente mostraria o
 * que acabou de chegar e esconderia o que já está atrasado.
 *
 * **Audita, e isso é deliberado mesmo sendo a home do painel.** O invariante
 * diz "todo acesso de operador a dado de cliente grava em `audit_log`", e o
 * resumo de uma exceção nomeia a conta. Uma linha por abertura de painel é
 * volume que o Postgres não sente; a alternativa seria uma exceção ao
 * invariante escrita em comentário, que é como invariante morre.
 */
export async function filaDeExcecoes(
  banco: Banco,
  operador: Operador,
  { limite = 100 }: { limite?: number } = {},
): Promise<ItemDaFila[]> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx
      .select()
      .from(excecoes)
      .where(eq(excecoes.estado, 'aberta'))
      .orderBy(asc(excecoes.abertaEm))
      .limit(limite);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.listou_fila',
      alvo: { tipo: 'plataforma', id: 'global' },
      metadata: { quantidade: linhas.length },
    });

    return linhas.map(paraItem);
  });
}

/**
 * Quantas estão abertas. **Não audita, e a diferença importa.**
 *
 * O invariante manda registrar todo acesso de operador a dado de cliente, e
 * `filaDeExcecoes` registra — o resumo de uma exceção nomeia a conta. Um
 * número não nomeia ninguém: ele não diz de quem é, nem o quê, nem quanto. É
 * o que o menu precisa para mostrar o contador, e é chamado em **toda**
 * navegação do painel; auditá-lo encheria a trilha de linhas que não
 * respondem "quem viu o dado de quem" — que é a pergunta que ela existe para
 * responder.
 *
 * Separada de `filaDeExcecoes` por isso, e não por desempenho: fosse só custo,
 * um `cache()` do React resolveria sem mexer na semântica da auditoria.
 */
export async function contarExcecoesAbertas(
  banco: Banco,
  operador: Operador,
  { accountId }: { accountId?: string | undefined } = {},
): Promise<number> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const [linha] = await tx
      .select({ quantas: sql<number>`count(*)::int` })
      .from(excecoes)
      .where(
        accountId === undefined
          ? eq(excecoes.estado, 'aberta')
          : and(eq(excecoes.estado, 'aberta'), eq(excecoes.accountId, accountId)),
      );
    return linha?.quantas ?? 0;
  });
}

export type ExcecaoNoHistorico = ItemDaFila & {
  /** O que a equipe respondeu ao fechar. Nulo enquanto está aberta. */
  devolutiva: string | null;
  resolvidaEm: Date | null;
  resolvidaPor: string | null;
  /** O nome de quem fechou. Nulo quando essa pessoa já não tem linha em `users`. */
  fechadaPorNome: string | null;
};

/**
 * O histórico de exceções de **uma** conta — abertas e fechadas.
 *
 * `filaDeExcecoes` responde "o que eu atendo agora" e por isso traz só as
 * abertas, de toda a carteira, da mais antiga para a mais nova. Esta responde
 * "o que já aconteceu com este cliente", e as duas diferenças saem daí: as
 * fechadas entram, e a ordem inverte — num histórico, o que interessa primeiro
 * é o que acabou de acontecer.
 *
 * **Audita, com ação própria.** Mesmo argumento de `operador.leu_conversa`: o
 * `detalhe` de uma exceção carrega o que o cliente escreveu, e isso é dado de
 * cliente dos mais sensíveis. Não é a moldura da tela, é o conteúdo dela.
 *
 * `leftJoin` em quem fechou, e não `innerJoin`: **enquanto a exceção está
 * aberta, `resolvida_por` é nulo** — o `check excecao_fechada_tem_quando` só
 * exige a coluna depois de fechada. Com junção interna, o histórico perderia
 * exatamente as abertas, que são as que o cliente ainda está esperando.
 */
export async function historicoDeExcecoes(
  banco: Banco,
  operador: Operador,
  { accountId, limite = 100 }: { accountId: string; limite?: number },
): Promise<ExcecaoNoHistorico[]> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx
      .select({ excecao: excecoes, fechadaPorNome: users.nome })
      .from(excecoes)
      .leftJoin(users, eq(users.id, excecoes.resolvidaPor))
      .where(eq(excecoes.accountId, accountId))
      .orderBy(desc(excecoes.abertaEm), desc(excecoes.id))
      .limit(limite);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.leu_excecoes_da_conta',
      alvo: { tipo: 'account', id: accountId },
      accountId,
      metadata: {
        quantidade: linhas.length,
        abertas: linhas.filter((l) => l.excecao.estado === 'aberta').length,
      },
    });

    return linhas.map((linha) => ({
      ...paraItem(linha.excecao),
      devolutiva: linha.excecao.devolutiva,
      resolvidaEm: linha.excecao.resolvidaEm,
      resolvidaPor: linha.excecao.resolvidaPor,
      fechadaPorNome: linha.fechadaPorNome,
    }));
  });
}

function paraItem(linha: typeof excecoes.$inferSelect): ItemDaFila {
  return {
    id: linha.id,
    chave: linha.chave,
    tipo: linha.tipo,
    severidade: linha.severidade,
    resumo: linha.resumo,
    detalhe: (linha.detalhe ?? {}) as Record<string, unknown>,
    estado: linha.estado,
    vezes: linha.vezes,
    abertaEm: linha.abertaEm,
    repetidaEm: linha.repetidaEm,
    accountId: linha.accountId,
    contatoId: linha.contatoId,
  };
}

/**
 * Fecha uma exceção com devolutiva.
 *
 * `resolvida` é "tratei isto"; `dispensada` é "não era nada". As duas pedem
 * texto: a devolutiva de uma resolução é o que o cliente ouve, e a de uma
 * dispensa é o que o próximo operador lê antes de reabrir a mesma discussão.
 *
 * O `check` da migration recusa `resolvida` sem devolutiva, então esta
 * validação é a segunda camada, não a única — e é a que devolve mensagem em
 * vez de SQLSTATE.
 */
export async function fecharExcecao(
  banco: Banco,
  operador: Operador,
  {
    excecaoId,
    como,
    devolutiva,
  }: { excecaoId: string; como: 'resolvida' | 'dispensada'; devolutiva: string },
): Promise<boolean> {
  if (devolutiva.trim() === '') {
    throw new Error('devolutiva é obrigatória para fechar uma exceção (RF-15)');
  }

  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const agora = new Date();
    const [linha] = await tx
      .update(excecoes)
      .set({
        estado: como,
        devolutiva: devolutiva.trim(),
        resolvidaEm: agora,
        resolvidaPor: operador.id,
      })
      // `estado = 'aberta'` no `where` é o que impede dois operadores de
      // fechar a mesma: o segundo não acha linha e recebe `false`.
      .where(and(eq(excecoes.id, excecaoId), eq(excecoes.estado, 'aberta')))
      .returning({
        id: excecoes.id,
        accountId: excecoes.accountId,
        contatoId: excecoes.contatoId,
        tipo: excecoes.tipo,
      });

    if (linha === undefined) return false;

    // **"Não era robô" devolve a conversa na hora.** O silêncio por suspeita
    // venceria sozinho em seis horas, mas uma pessoa de verdade não pode
    // esperar isso depois de alguém da equipe já ter olhado e visto que é gente.
    if (como === 'dispensada' && linha.tipo === 'suspeito_de_robo' && linha.contatoId !== null) {
      await tx
        .update(contatos)
        .set({ silenciadoAte: null })
        .where(eq(contatos.id, linha.contatoId));
    }

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: como === 'resolvida' ? 'operador.resolveu_excecao' : 'operador.dispensou_excecao',
      alvo: { tipo: 'excecao', id: linha.id },
      ...(linha.accountId === null ? {} : { accountId: linha.accountId }),
      metadata: { tipo: linha.tipo, devolutiva: devolutiva.trim() },
    });

    return true;
  });
}

// ---------------------------------------------------------------------------
// Controles globais — o interruptor geral
// ---------------------------------------------------------------------------

export type ControlesGlobais = {
  escritaPausada: boolean;
  motivo: string | null;
  atualizadoEm: Date | null;
};

const SOLTO: ControlesGlobais = { escritaPausada: false, motivo: null, atualizadoEm: null };

/**
 * O estado do interruptor geral.
 *
 * Tolera a linha não existir e devolve "solto", como `controlesDaContaDe` já
 * faz. Banco recém-migrado sem a semente não pode significar plataforma
 * parada — errar aqui para o lado de parar tudo seria uma falha de
 * disponibilidade causada pela própria proteção.
 */
export async function controlesGlobaisAtuais(banco: Banco): Promise<ControlesGlobais> {
  return comContexto(banco, { papel: 'sistema', motivo: 'ler interruptor geral' }, async (tx) => {
    const [linha] = await tx
      .select({
        escritaPausada: controlesGlobais.escritaPausada,
        motivo: controlesGlobais.motivo,
        atualizadoEm: controlesGlobais.atualizadoEm,
      })
      .from(controlesGlobais)
      .limit(1);
    return linha ?? SOLTO;
  });
}

/**
 * Liga ou desliga a escrita em Ads em **todas** as contas.
 *
 * O motor é quem decide se este operador pode (pausar é de qualquer um,
 * retomar pede `admin`); aqui só se executa e registra. O alvo é
 * `plataforma:global` porque o evento não pertence a conta nenhuma, e
 * `accountId` fica nulo — a coluna é anulável exatamente para isto.
 */
export async function definirPausaGlobal(
  banco: Banco,
  operador: Operador,
  { pausada, motivo }: { pausada: boolean; motivo: string },
): Promise<void> {
  if (motivo.trim() === '') throw new Error('o interruptor geral exige motivo escrito');

  await comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    await tx
      .update(controlesGlobais)
      .set({
        escritaPausada: pausada,
        motivo: motivo.trim(),
        atualizadoEm: new Date(),
        atualizadoPor: operador.id,
      })
      .where(eq(controlesGlobais.id, true));

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: pausada ? 'operador.pausou_escrita_global' : 'operador.retomou_escrita_global',
      alvo: { tipo: 'plataforma', id: 'global' },
      metadata: { motivo: motivo.trim() },
    });
  });
}

// ---------------------------------------------------------------------------
// Atendimento humano — o agente cala
// ---------------------------------------------------------------------------

export type AtendimentoAberto = {
  id: string;
  contatoId: string;
  operadorId: string;
  motivo: string;
  assumidoEm: Date;
  devolveEm: Date;
};

/** 24 horas. O operador esquecer de devolver custa um dia de silêncio, não a conversa. */
export const PRAZO_DO_ATENDIMENTO_EM_HORAS = 24;

/**
 * O atendimento aberto de um contato, **devolvendo o vencido pelo caminho**.
 *
 * A devolução pelo prazo acontece na leitura, e não num trabalho agendado, por
 * um motivo concreto: **não existe agendador no projeto**. O
 * `apps/worker/src/lembretes.ts` registra que o primeiro trabalho agendado
 * "precisa de Cron… e simplesmente não dispara". Um prazo que dependesse de
 * cron seria um prazo que nunca chega, e o agente ficaria calado para sempre
 * no primeiro esquecimento.
 *
 * Avaliar na leitura dá o mesmo efeito observável — passadas 24 horas o agente
 * volta a responder — sem depender de infraestrutura que não está de pé. E
 * roda no caminho que importa: é esta função que o webhook chama antes de
 * decidir se fala.
 */
export async function atendimentoAbertoDoContato(
  banco: Banco,
  contatoId: string,
  agora: Date = new Date(),
): Promise<AtendimentoAberto | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'ler atendimento humano' }, async (tx) => {
    const vencidos = await tx
      .update(atendimentoHumano)
      .set({ devolvidoEm: agora, devolvidoPor: 'prazo' })
      .where(
        and(
          eq(atendimentoHumano.contatoId, contatoId),
          isNull(atendimentoHumano.devolvidoEm),
          lte(atendimentoHumano.devolveEm, agora),
        ),
      )
      .returning({ id: atendimentoHumano.id, accountId: atendimentoHumano.accountId });

    for (const vencido of vencidos) {
      await auditoriaEm(tx).registrar({
        ator: { tipo: 'sistema', origem: 'prazo-do-atendimento' },
        acao: 'atendimento.devolvido_por_prazo',
        alvo: { tipo: 'contato', id: contatoId },
        ...(vencido.accountId === null ? {} : { accountId: vencido.accountId }),
        metadata: { atendimentoId: vencido.id, horas: PRAZO_DO_ATENDIMENTO_EM_HORAS },
      });
    }

    const [linha] = await tx
      .select({
        id: atendimentoHumano.id,
        contatoId: atendimentoHumano.contatoId,
        operadorId: atendimentoHumano.operadorId,
        motivo: atendimentoHumano.motivo,
        assumidoEm: atendimentoHumano.assumidoEm,
        devolveEm: atendimentoHumano.devolveEm,
      })
      .from(atendimentoHumano)
      .where(and(eq(atendimentoHumano.contatoId, contatoId), isNull(atendimentoHumano.devolvidoEm)))
      .limit(1);

    return linha;
  });
}

/**
 * O operador assume a conversa. A partir daqui o agente não responde este
 * contato — quem responde é gente.
 *
 * Devolve `undefined` quando já havia atendimento aberto: o índice único
 * parcial recusa o segundo, e dois operadores na mesma conversa é a versão
 * humana do problema que o silêncio do agente resolve.
 */
export async function assumirAtendimento(
  banco: Banco,
  operador: Operador,
  {
    contatoId,
    accountId,
    motivo,
    agora = new Date(),
  }: { contatoId: string; accountId?: string | undefined; motivo: string; agora?: Date },
): Promise<AtendimentoAberto | undefined> {
  if (motivo.trim() === '') throw new Error('assumir a conversa exige motivo escrito');

  const devolveEm = new Date(agora.getTime() + PRAZO_DO_ATENDIMENTO_EM_HORAS * 3_600_000);

  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const [linha] = await tx
      .insert(atendimentoHumano)
      .values({
        contatoId,
        accountId: accountId ?? null,
        operadorId: operador.id,
        motivo: motivo.trim(),
        assumidoEm: agora,
        devolveEm,
      })
      .onConflictDoNothing()
      .returning({
        id: atendimentoHumano.id,
        contatoId: atendimentoHumano.contatoId,
        operadorId: atendimentoHumano.operadorId,
        motivo: atendimentoHumano.motivo,
        assumidoEm: atendimentoHumano.assumidoEm,
        devolveEm: atendimentoHumano.devolveEm,
      });

    if (linha === undefined) return undefined;

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.assumiu_conversa',
      alvo: { tipo: 'contato', id: contatoId },
      ...(accountId === undefined ? {} : { accountId }),
      metadata: { motivo: motivo.trim(), devolveEm: devolveEm.toISOString() },
    });

    return linha;
  });
}

export type AtendimentoNaFila = {
  id: string;
  contatoId: string;
  accountId: string | null;
  operadorId: string;
  operador: string;
  motivo: string;
  assumidoEm: Date;
  devolveEm: Date;
};

/**
 * Todos os atendimentos abertos, de toda a carteira.
 *
 * **Existe porque esquecer de devolver é o modo de falha esperado**, e até
 * aqui não havia onde ver que isso aconteceu: o atendimento só aparecia
 * entrando na conta daquele cliente, e quem não soubesse em qual conta
 * procurar não tinha como descobrir. O agente fica calado para aquele contato
 * enquanto isso — ou seja, o cliente fica sem ninguém: nem a máquina, nem a
 * pessoa que esqueceu.
 *
 * As vencidas não aparecem: `atendimentoAbertoDoContato` as devolve na
 * leitura, e listar aqui o que já voltou ao agente seria mostrar um problema
 * que não existe mais.
 */
export async function atendimentosAbertos(
  banco: Banco,
  operador: Operador,
  agora: Date = new Date(),
): Promise<AtendimentoNaFila[]> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx
      .select({
        id: atendimentoHumano.id,
        contatoId: atendimentoHumano.contatoId,
        accountId: atendimentoHumano.accountId,
        operadorId: atendimentoHumano.operadorId,
        operador: users.nome,
        motivo: atendimentoHumano.motivo,
        assumidoEm: atendimentoHumano.assumidoEm,
        devolveEm: atendimentoHumano.devolveEm,
      })
      .from(atendimentoHumano)
      .innerJoin(users, eq(users.id, atendimentoHumano.operadorId))
      .where(
        and(
          isNull(atendimentoHumano.devolvidoEm),
          // O prazo já passou quer dizer que o agente voltou: quem devolve de
          // fato é a leitura por contato, no caminho do webhook.
          //
          // Operador do Drizzle e não `sql` cru: com `sql` o driver recebe o
          // `Date` e não sabe ligá-lo no parâmetro — já me pegou três vezes
          // neste trabalho, sempre em tempo de execução e nunca no `tsc`.
          gt(atendimentoHumano.devolveEm, agora),
        ),
      )
      .orderBy(asc(atendimentoHumano.assumidoEm));

    return linhas;
  });
}

/** Devolve a conversa ao agente. `false` quando não havia atendimento aberto. */
export async function devolverAtendimento(
  banco: Banco,
  operador: Operador,
  { contatoId, agora = new Date() }: { contatoId: string; agora?: Date },
): Promise<boolean> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const [linha] = await tx
      .update(atendimentoHumano)
      .set({ devolvidoEm: agora, devolvidoPor: 'operador' })
      .where(and(eq(atendimentoHumano.contatoId, contatoId), isNull(atendimentoHumano.devolvidoEm)))
      .returning({ id: atendimentoHumano.id, accountId: atendimentoHumano.accountId });

    if (linha === undefined) return false;

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.devolveu_conversa',
      alvo: { tipo: 'contato', id: contatoId },
      ...(linha.accountId === null ? {} : { accountId: linha.accountId }),
      metadata: { atendimentoId: linha.id },
    });

    return true;
  });
}
