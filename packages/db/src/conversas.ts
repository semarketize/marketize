import { and, asc, desc, eq, or, sql, type SQL } from 'drizzle-orm';
import type { Ator } from '@marketize/core/audit';
import { FILTROS_DO_SUPORTE, type FiltroDoSuporte } from '@marketize/core/dominio';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto, type BancoComContexto } from './contexto';
import type { Operador } from './acesso-operador';
import {
  atendimentoHumano,
  contatos,
  conversaMensagens,
  excecoes,
  numerosBloqueados,
  users,
  type TipoDeExcecao,
} from './schema/index';

/**
 * As conversas do suporte — a aba Suporte do gestor, no jeito do WhatsApp Web.
 *
 * **Pelo contato, e não pela conta.** A tela de conversa que já existia vive
 * dentro de uma conta, e por isso quem nunca se cadastrou não aparecia em
 * lugar nenhum: nem a pessoa que só perguntou o preço, nem os três robôs que
 * custaram a fatura de outubro/2026. Aqui a lista é de **todo número que já
 * falou com o agente**, e a conta é um dado do contato, quando existe.
 *
 * Roda como `operador`: tudo o que se lê aqui tem grant de leitura para ele
 * desde as migrations 0002 a 0014. As duas leituras que nomeiam pessoas — a
 * lista e a conversa — auditam na mesma transação; as que só contam, não.
 */

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}

function comoOperador(operador: Operador) {
  return { papel: operador.papel, userId: operador.id } as const;
}

const paraData = (valor: unknown): Date | null =>
  valor === null || valor === undefined ? null : new Date(valor as string);

// ---------------------------------------------------------------------------
// Os estados de um contato, em SQL — usados na lista, nos filtros e na contagem
// ---------------------------------------------------------------------------

/**
 * Uma coluna de `contatos`, **sempre com o nome da tabela na frente**.
 *
 * Não é estilo. Em consulta de uma tabela só, o Drizzle escreve
 * `${contatos.telefone}` como `"telefone"`, sem a tabela — e dentro de uma
 * subconsulta o Postgres resolve o nome pela tabela mais próxima. Em
 * `exists (select 1 from numeros_bloqueados b where b.telefone = "telefone")`
 * o `"telefone"` virou o da própria lista de bloqueio: todo contato saía
 * bloqueado, e a conta de qualquer um saía como a de outro cliente. A tela
 * pegou isso; `conversas.test.ts` prende.
 *
 * Toda consulta deste módulo lê `contatos` sem apelido, então o nome cru é a
 * tabela de fora em qualquer profundidade.
 */
const DO_CONTATO = (coluna: 'id' | 'user_id' | 'telefone' | 'silenciado_ate' | 'nome_do_perfil') =>
  sql.raw(`contatos.${coluna}`);

/** Uma exceção aberta deste tipo, para este contato. */
const excecaoAberta = (tipo: TipoDeExcecao): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${excecoes} e where e.contato_id = ${DO_CONTATO('id')} and e.estado = 'aberta' and e.tipo = ${tipo})`;

const PEDIU_PESSOA = excecaoAberta('pediu_pessoa');

/** Alguém da equipe assumiu e ainda não devolveu — nem o prazo de 24 horas venceu. */
const COM_A_EQUIPE = sql<boolean>`exists (select 1 from ${atendimentoHumano} ah where ah.contato_id = ${DO_CONTATO('id')} and ah.devolvido_em is null and ah.devolve_em > now())`;

/** Suspeita aberta na fila, ou o silêncio ainda correndo. */
const SUSPEITO = sql<boolean>`(${excecaoAberta('suspeito_de_robo')} or coalesce(${DO_CONTATO('silenciado_ate')} > now(), false))`;

const BLOQUEADO = sql<boolean>`exists (select 1 from ${numerosBloqueados} b where b.telefone = ${DO_CONTATO('telefone')})`;

const CLIENTE = sql<boolean>`(${DO_CONTATO('user_id')} is not null)`;

/** A hora da última mensagem — de qualquer lado. É por ela que a lista ordena, como no WhatsApp. */
const ULTIMA_EM = sql`(select max(m.criado_em) from ${conversaMensagens} m where m.contato_id = ${DO_CONTATO('id')})`;

/** Os recortes moram no domínio: a tela e o banco falam da mesma lista. */
export const FILTROS_DE_CONVERSA = FILTROS_DO_SUPORTE;
export type FiltroDeConversa = FiltroDoSuporte;

const CONDICAO_DO_FILTRO: Record<FiltroDeConversa, SQL | undefined> = {
  todas: undefined,
  pediram_gente: PEDIU_PESSOA,
  com_a_equipe: COM_A_EQUIPE,
  suspeitos: SUSPEITO,
  clientes: CLIENTE,
  sem_cadastro: sql`(${DO_CONTATO('user_id')} is null)`,
  bloqueados: BLOQUEADO,
};

export type ContaDoContato = { id: string; nome: string };

/** As contas do usuário ligado ao contato, em ordem de nome. Vazio para quem não se cadastrou. */
const CONTAS = sql<ContaDoContato[]>`coalesce((
  select json_agg(json_build_object('id', a.id, 'nome', a.nome) order by a.nome)
  from usuarios_contas uc join accounts a on a.id = uc.account_id
  where uc.user_id = ${DO_CONTATO('user_id')}
), '[]'::json)`;

// ---------------------------------------------------------------------------
// A lista
// ---------------------------------------------------------------------------

export type ConversaNaLista = {
  contatoId: string;
  telefone: string;
  /** O nome do cadastro, ou o do perfil do WhatsApp. Nulo quando nenhum dos dois existe. */
  nome: string | null;
  cliente: boolean;
  contas: ContaDoContato[];
  ultima: { papel: 'pessoa' | 'agente'; texto: string; em: Date } | undefined;
  pediuPessoa: boolean;
  /** O nome de quem da equipe está atendendo, quando alguém está. */
  atendente: string | undefined;
  suspeito: boolean;
  bloqueado: boolean;
};

export const LIMITE_DA_LISTA = 150;

/**
 * Todo número que já falou com o agente, da conversa mais recente para a mais
 * antiga — como o WhatsApp ordena.
 *
 * **A busca e o filtro são em SQL**, pelo mesmo motivo de `leads.ts`: filtrar
 * em memória depois do `limit` devolveria menos linhas do que cabem, e a pessoa
 * concluiria que não existe a conversa que ela está procurando.
 *
 * A busca acha pelo nome do cadastro, pelo nome do perfil, pelo nome do
 * negócio e pelos dígitos do telefone — digitado com máscara ou sem.
 */
export async function listarConversas(
  banco: Banco,
  operador: Operador,
  {
    filtro = 'todas',
    busca,
    limite = LIMITE_DA_LISTA,
  }: { filtro?: FiltroDeConversa; busca?: string | undefined; limite?: number } = {},
): Promise<ConversaNaLista[]> {
  return comContexto(banco, comoOperador(operador), async (tx) => {
    const condicoes: SQL[] = [];
    const doFiltro = CONDICAO_DO_FILTRO[filtro];
    if (doFiltro !== undefined) condicoes.push(doFiltro);

    const termo = busca?.trim() ?? '';
    if (termo !== '') {
      const texto = `%${termo}%`;
      const digitos = termo.replace(/\D/g, '');
      const porTexto = or(
        sql`${users.nome} ilike ${texto}`,
        sql`${DO_CONTATO('nome_do_perfil')} ilike ${texto}`,
        sql`exists (select 1 from usuarios_contas uc join accounts a on a.id = uc.account_id where uc.user_id = ${DO_CONTATO('user_id')} and a.nome ilike ${texto})`,
        ...(digitos.length >= 3 ? [sql`${DO_CONTATO('telefone')} like ${`%${digitos}%`}`] : []),
      );
      if (porTexto !== undefined) condicoes.push(porTexto);
    }

    const linhas = await tx
      .select({
        contatoId: contatos.id,
        telefone: contatos.telefone,
        nomeDoPerfil: contatos.nomeDoPerfil,
        nomeDoCadastro: users.nome,
        cliente: CLIENTE,
        contas: CONTAS,
        ultimaEm: ULTIMA_EM,
        ultimoTexto: sql<
          string | null
        >`(select m.texto from ${conversaMensagens} m where m.contato_id = ${DO_CONTATO('id')} order by m.criado_em desc, m.id desc limit 1)`,
        ultimoPapel: sql<
          'pessoa' | 'agente' | null
        >`(select m.papel from ${conversaMensagens} m where m.contato_id = ${DO_CONTATO('id')} order by m.criado_em desc, m.id desc limit 1)`,
        pediuPessoa: PEDIU_PESSOA,
        atendente: sql<
          string | null
        >`(select coalesce(u.nome, 'Alguém da equipe') from ${atendimentoHumano} ah left join users u on u.id = ah.operador_id where ah.contato_id = ${DO_CONTATO('id')} and ah.devolvido_em is null and ah.devolve_em > now() limit 1)`,
        suspeito: SUSPEITO,
        bloqueado: BLOQUEADO,
      })
      .from(contatos)
      .leftJoin(users, eq(users.id, contatos.userId))
      .where(condicoes.length === 0 ? undefined : and(...condicoes))
      .orderBy(sql`${ULTIMA_EM} desc nulls last`, desc(contatos.ultimoContatoEm))
      .limit(limite);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.listou_conversas',
      alvo: { tipo: 'plataforma', id: 'global' },
      metadata: { quantidade: linhas.length, filtro, buscou: termo !== '' },
    });

    return linhas.map((linha) => {
      const em = paraData(linha.ultimaEm);
      return {
        contatoId: linha.contatoId,
        telefone: linha.telefone,
        nome: linha.nomeDoCadastro ?? linha.nomeDoPerfil,
        cliente: linha.cliente,
        contas: linha.contas,
        ultima:
          em === null || linha.ultimoTexto === null || linha.ultimoPapel === null
            ? undefined
            : { papel: linha.ultimoPapel, texto: linha.ultimoTexto, em },
        pediuPessoa: linha.pediuPessoa,
        atendente: linha.atendente ?? undefined,
        suspeito: linha.suspeito,
        bloqueado: linha.bloqueado,
      };
    });
  });
}

/**
 * Quantas conversas cada filtro traz. **Não audita**: um número não nomeia
 * ninguém — o mesmo argumento de `contarExcecoesAbertas`.
 */
export async function contarConversas(
  banco: Banco,
  operador: Operador,
): Promise<Record<FiltroDeConversa, number>> {
  return comContexto(banco, comoOperador(operador), async (tx) => {
    const contar = (condicao: SQL | undefined) =>
      condicao === undefined
        ? sql<number>`count(*)::int`
        : sql<number>`(count(*) filter (where ${condicao}))::int`;

    const [linha] = await tx
      .select(
        Object.fromEntries(
          FILTROS_DE_CONVERSA.map((filtro) => [filtro, contar(CONDICAO_DO_FILTRO[filtro])]),
        ) as Record<FiltroDeConversa, SQL<number>>,
      )
      .from(contatos);

    return Object.fromEntries(
      FILTROS_DE_CONVERSA.map((filtro) => [filtro, linha?.[filtro] ?? 0]),
    ) as Record<FiltroDeConversa, number>;
  });
}

/**
 * Um carimbo que muda quando algo novo acontece em qualquer conversa.
 *
 * É o que deixa a aba se atualizar sozinha sem auditar a cada poucos segundos:
 * a tela pergunta só isto, e só relê a lista e a conversa — que auditam —
 * quando o carimbo mudou. Não nomeia ninguém, então não audita.
 */
export async function novidadeDoSuporte(banco: Banco, operador: Operador): Promise<string> {
  return comContexto(banco, comoOperador(operador), async (tx) => {
    const [linha] = await tx.execute<{ carimbo: string | null }>(sql`
      select greatest(
        (select max(greatest(criado_em, coalesce(entrega_em, criado_em))) from ${conversaMensagens}),
        (select max(greatest(aberta_em, coalesce(resolvida_em, aberta_em))) from ${excecoes}),
        (select max(greatest(assumido_em, coalesce(devolvido_em, assumido_em))) from ${atendimentoHumano}),
        (select max(bloqueado_em) from ${numerosBloqueados}),
        (select max(silenciado_ate) from ${contatos})
      )::text as carimbo
    `);
    // Bloqueio apagado não deixa data para trás; a contagem muda, e o carimbo
    // junto. Sem isto, desbloquear num computador não apareceria no outro.
    const [quantos] = await tx.execute<{ bloqueados: number }>(
      sql`select count(*)::int as bloqueados from ${numerosBloqueados}`,
    );
    return `${linha?.carimbo ?? ''}|${String(quantos?.bloqueados ?? 0)}`;
  });
}

// ---------------------------------------------------------------------------
// A conversa aberta
// ---------------------------------------------------------------------------

export type FalaDoSuporte = {
  id: string;
  papel: 'pessoa' | 'agente';
  texto: string;
  em: Date;
  /** Quem da equipe mandou pelo painel (migration 0015). Nulo na fala do agente. */
  equipe: string | null;
  /** O modelo que escreveu, quando foi o modelo. Nulo nas frases fixas. */
  modelo: string | null;
  entrega: 'enviada' | 'entregue' | 'lida' | 'falhou' | null;
  entregaErro: string | null;
};

/**
 * O que aconteceu na conversa fora das mensagens — as marcas no meio dela.
 *
 * É daqui que sai o "quando passou para gente": a pessoa pediu alguém
 * (`excecao` de `pediu_pessoa`), alguém da equipe assumiu, e a conversa voltou
 * ao agente — pela mão de alguém ou pelo prazo de 24 horas.
 */
export type EventoDaConversa =
  | {
      tipo: 'excecao';
      em: Date;
      tipoDaExcecao: TipoDeExcecao;
      resumo: string;
      estado: 'aberta' | 'resolvida' | 'dispensada';
    }
  | { tipo: 'assumida'; em: Date; quem: string; motivo: string }
  | { tipo: 'devolvida'; em: Date; peloPrazo: boolean }
  | { tipo: 'bloqueado'; em: Date; motivo: string };

export type AtendimentoDaConversa = {
  operadorId: string;
  quem: string;
  motivo: string;
  desde: Date;
  devolveEm: Date;
};

export type BloqueioDaConversa = {
  motivo: string;
  em: Date;
  /** Quando a Meta também aceitou. Nulo enquanto vale só do nosso lado. */
  naMetaEm: Date | null;
  metaRecusou: string | null;
  tentativas: number;
};

export type ConversaDoSuporte = {
  contatoId: string;
  telefone: string;
  nome: string | null;
  nomeDoPerfil: string | null;
  cliente: boolean;
  contas: ContaDoContato[];
  falas: FalaDoSuporte[];
  /** A conversa tem mais falas do que as que vieram — a tela diz isso no topo. */
  cortada: boolean;
  eventos: EventoDaConversa[];
  atendimento: AtendimentoDaConversa | undefined;
  bloqueio: BloqueioDaConversa | undefined;
  /** O silêncio por suspeita de robô, se ainda estiver correndo. */
  silenciadoAte: Date | undefined;
  /** A suspeita aberta na fila, se houver — é a que "é gente" e "bloquear" fecham. */
  suspeitaAberta: string | undefined;
  primeiroContatoEm: Date;
};

export const FALAS_NA_CONVERSA = 300;

/**
 * Uma conversa inteira, com as marcas do que aconteceu nela.
 *
 * **Audita como `operador.leu_conversa`**, a mesma ação da tela da conta: é o
 * mesmo dado, e duas ações para a mesma leitura dividiriam a pergunta "quem
 * leu a conversa desta pessoa" em duas buscas. A conta entra quando o contato
 * tem uma só; com duas, não dá para dizer de qual é a conversa.
 *
 * `undefined` para contato que não existe.
 */
export async function conversaDoSuporte(
  banco: Banco,
  operador: Operador,
  contatoId: string,
  { limite = FALAS_NA_CONVERSA }: { limite?: number } = {},
): Promise<ConversaDoSuporte | undefined> {
  return comContexto(banco, comoOperador(operador), async (tx) => {
    const [contato] = await tx
      .select({
        telefone: contatos.telefone,
        nomeDoPerfil: contatos.nomeDoPerfil,
        nomeDoCadastro: users.nome,
        cliente: CLIENTE,
        contas: CONTAS,
        silenciadoAte: contatos.silenciadoAte,
        primeiroContatoEm: contatos.primeiroContatoEm,
      })
      .from(contatos)
      .leftJoin(users, eq(users.id, contatos.userId))
      .where(eq(contatos.id, contatoId))
      .limit(1);
    if (contato === undefined) return undefined;

    const falas = await tx
      .select({
        id: conversaMensagens.id,
        papel: conversaMensagens.papel,
        texto: conversaMensagens.texto,
        em: conversaMensagens.criadoEm,
        equipe: sql<
          string | null
        >`case when ${conversaMensagens.operadorId} is null then null else coalesce(${users.nome}, 'Equipe') end`,
        modelo: conversaMensagens.modelo,
        entrega: conversaMensagens.entrega,
        entregaErro: conversaMensagens.entregaErro,
      })
      .from(conversaMensagens)
      .leftJoin(users, eq(users.id, conversaMensagens.operadorId))
      .where(eq(conversaMensagens.contatoId, contatoId))
      .orderBy(desc(conversaMensagens.criadoEm), desc(conversaMensagens.id))
      .limit(limite);

    const doContato = await tx
      .select({
        tipo: excecoes.tipo,
        resumo: excecoes.resumo,
        estado: excecoes.estado,
        abertaEm: excecoes.abertaEm,
        id: excecoes.id,
      })
      .from(excecoes)
      .where(eq(excecoes.contatoId, contatoId))
      .orderBy(asc(excecoes.abertaEm));

    const atendimentos = await tx
      .select({
        operadorId: atendimentoHumano.operadorId,
        quem: users.nome,
        motivo: atendimentoHumano.motivo,
        assumidoEm: atendimentoHumano.assumidoEm,
        devolveEm: atendimentoHumano.devolveEm,
        devolvidoEm: atendimentoHumano.devolvidoEm,
        devolvidoPor: atendimentoHumano.devolvidoPor,
      })
      .from(atendimentoHumano)
      .leftJoin(users, eq(users.id, atendimentoHumano.operadorId))
      .where(eq(atendimentoHumano.contatoId, contatoId))
      .orderBy(asc(atendimentoHumano.assumidoEm));

    const [bloqueio] = await tx
      .select({
        motivo: numerosBloqueados.motivo,
        em: numerosBloqueados.bloqueadoEm,
        naMetaEm: numerosBloqueados.naMetaEm,
        metaRecusou: numerosBloqueados.metaRecusou,
        tentativas: numerosBloqueados.tentativas,
      })
      .from(numerosBloqueados)
      .where(eq(numerosBloqueados.telefone, contato.telefone))
      .limit(1);

    // A primeira fala que coube na tela. Marca mais antiga que ela ficaria
    // pendurada no topo, sem a conversa em volta que a explica.
    const maisAntiga = falas.at(-1)?.em;
    const depoisDoInicio = (em: Date) =>
      falas.length < limite || maisAntiga === undefined || em >= maisAntiga;

    const agora = Date.now();
    const eventos: EventoDaConversa[] = [
      ...doContato.map((e): EventoDaConversa => ({
        tipo: 'excecao',
        em: e.abertaEm,
        tipoDaExcecao: e.tipo,
        resumo: e.resumo,
        estado: e.estado,
      })),
      ...atendimentos.flatMap((a): EventoDaConversa[] => [
        {
          tipo: 'assumida',
          em: a.assumidoEm,
          quem: a.quem ?? 'Alguém da equipe',
          motivo: a.motivo,
        },
        ...(a.devolvidoEm === null
          ? []
          : [
              {
                tipo: 'devolvida' as const,
                em: a.devolvidoEm,
                peloPrazo: a.devolvidoPor === 'prazo',
              },
            ]),
      ]),
      ...(bloqueio === undefined
        ? []
        : [{ tipo: 'bloqueado' as const, em: bloqueio.em, motivo: bloqueio.motivo }]),
    ]
      .filter((evento) => depoisDoInicio(evento.em))
      .sort((a, b) => a.em.getTime() - b.em.getTime());

    const aberto = atendimentos.find(
      (a) => a.devolvidoEm === null && a.devolveEm.getTime() > agora,
    );

    const conta = contato.contas.length === 1 ? contato.contas[0] : undefined;
    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.leu_conversa',
      alvo: { tipo: 'contato', id: contatoId },
      ...(conta === undefined ? {} : { accountId: conta.id }),
      metadata: { falas: falas.length, pelo: 'suporte' },
    });

    return {
      contatoId,
      telefone: contato.telefone,
      nome: contato.nomeDoCadastro ?? contato.nomeDoPerfil,
      nomeDoPerfil: contato.nomeDoPerfil,
      cliente: contato.cliente,
      contas: contato.contas,
      cortada: falas.length >= limite,
      falas: falas.reverse(),
      eventos,
      atendimento:
        aberto === undefined
          ? undefined
          : {
              operadorId: aberto.operadorId,
              quem: aberto.quem ?? 'Alguém da equipe',
              motivo: aberto.motivo,
              desde: aberto.assumidoEm,
              devolveEm: aberto.devolveEm,
            },
      bloqueio,
      silenciadoAte:
        contato.silenciadoAte !== null && contato.silenciadoAte.getTime() > agora
          ? contato.silenciadoAte
          : undefined,
      suspeitaAberta: doContato.find((e) => e.tipo === 'suspeito_de_robo' && e.estado === 'aberta')
        ?.id,
      primeiroContatoEm: contato.primeiroContatoEm,
    };
  });
}

/**
 * O que uma ação precisa saber do contato: o telefone para onde mandar, a
 * conta que a trilha e o atendimento carregam — só quando é uma; com duas, não
 * dá para dizer de qual negócio é a conversa — e se o número está bloqueado.
 *
 * **Não audita**, como `estadoDaEntrada`: é composição de uma ação que já
 * audita, não um acesso novo. E sai do banco, nunca do pedido — a conta que a
 * tela mandasse seria a conta que um corpo forjado escolhe.
 */
export async function contatoParaAcao(
  banco: Banco,
  operador: Operador,
  contatoId: string,
): Promise<{ telefone: string; contaUnica: string | undefined; bloqueado: boolean } | undefined> {
  return comContexto(banco, comoOperador(operador), async (tx) => {
    const [linha] = await tx
      .select({ telefone: contatos.telefone, contas: CONTAS, bloqueado: BLOQUEADO })
      .from(contatos)
      .where(eq(contatos.id, contatoId))
      .limit(1);
    if (linha === undefined) return undefined;
    return {
      telefone: linha.telefone,
      contaUnica: linha.contas.length === 1 ? linha.contas[0]?.id : undefined,
      bloqueado: linha.bloqueado,
    };
  });
}

// ---------------------------------------------------------------------------
// Bloquear, desbloquear e liberar — pela conversa
// ---------------------------------------------------------------------------

async function telefoneDoContato(tx: BancoComContexto, contatoId: string) {
  const [linha] = await tx
    .select({ telefone: contatos.telefone })
    .from(contatos)
    .where(eq(contatos.id, contatoId))
    .limit(1);
  return linha?.telefone;
}

/**
 * Fecha a suspeita de robô aberta deste contato, se houver. Bloquear resolve;
 * "é gente" dispensa. Sem isto o cartão continuaria na Supervisão pedindo uma
 * decisão que alguém já tomou pela conversa.
 */
async function fecharSuspeita(
  tx: BancoComContexto,
  operador: Operador,
  contatoId: string,
  como: 'resolvida' | 'dispensada',
  devolutiva: string,
): Promise<void> {
  const fechadas = await tx
    .update(excecoes)
    .set({ estado: como, devolutiva, resolvidaEm: new Date(), resolvidaPor: operador.id })
    .where(
      and(
        eq(excecoes.contatoId, contatoId),
        eq(excecoes.tipo, 'suspeito_de_robo'),
        eq(excecoes.estado, 'aberta'),
      ),
    )
    .returning({ id: excecoes.id, accountId: excecoes.accountId });

  for (const fechada of fechadas) {
    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: como === 'resolvida' ? 'operador.resolveu_excecao' : 'operador.dispensou_excecao',
      alvo: { tipo: 'excecao', id: fechada.id },
      ...(fechada.accountId === null ? {} : { accountId: fechada.accountId }),
      metadata: { tipo: 'suspeito_de_robo', devolutiva },
    });
  }
}

/**
 * Bloqueia o número deste contato. Devolve o telefone, para quem chama pedir
 * o bloqueio à Meta — ou `undefined` se o contato não existe.
 *
 * Bloquear de novo um número já bloqueado não é erro: devolve o telefone e não
 * grava nada, porque nada mudou.
 */
export async function bloquearNumero(
  banco: Banco,
  operador: Operador,
  { contatoId, motivo }: { contatoId: string; motivo: string },
): Promise<{ telefone: string } | undefined> {
  const devolutiva = motivo.trim();
  if (devolutiva === '') throw new Error('bloquear um número exige motivo escrito');

  return comContexto(banco, comoOperador(operador), async (tx) => {
    const telefone = await telefoneDoContato(tx, contatoId);
    if (telefone === undefined) return undefined;

    const [novo] = await tx
      .insert(numerosBloqueados)
      .values({ telefone, motivo: devolutiva, bloqueadoPor: operador.id })
      .onConflictDoNothing()
      .returning({ telefone: numerosBloqueados.telefone });
    if (novo === undefined) return { telefone };

    await fecharSuspeita(tx, operador, contatoId, 'resolvida', devolutiva);
    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.bloqueou_numero',
      alvo: { tipo: 'contato', id: contatoId },
      metadata: { telefone, motivo: devolutiva },
    });
    return { telefone };
  });
}

/**
 * Tira o número da lista. Devolve o telefone e se a Meta também tinha
 * bloqueado — nesse caso quem chama pede o desbloqueio lá.
 */
export async function desbloquearNumero(
  banco: Banco,
  operador: Operador,
  { contatoId, motivo }: { contatoId: string; motivo: string },
): Promise<{ telefone: string; estavaNaMeta: boolean } | undefined> {
  const porque = motivo.trim();
  if (porque === '') throw new Error('desbloquear um número exige motivo escrito');

  return comContexto(banco, comoOperador(operador), async (tx) => {
    const telefone = await telefoneDoContato(tx, contatoId);
    if (telefone === undefined) return undefined;

    const [removido] = await tx
      .delete(numerosBloqueados)
      .where(eq(numerosBloqueados.telefone, telefone))
      .returning({ naMetaEm: numerosBloqueados.naMetaEm });
    if (removido === undefined) return undefined;

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.desbloqueou_numero',
      alvo: { tipo: 'contato', id: contatoId },
      metadata: { telefone, motivo: porque, estavaNaMeta: removido.naMetaEm !== null },
    });
    return { telefone, estavaNaMeta: removido.naMetaEm !== null };
  });
}

/**
 * "É gente": tira o silêncio de suspeita de robô e dispensa a suspeita.
 *
 * `false` só para contato que não existe. Liberar quem já estava livre não é
 * erro — o operador pode estar fechando a suspeita depois de o silêncio vencer.
 */
export async function liberarContato(
  banco: Banco,
  operador: Operador,
  { contatoId, motivo }: { contatoId: string; motivo: string },
): Promise<boolean> {
  const porque = motivo.trim();
  if (porque === '') throw new Error('liberar um contato exige motivo escrito');

  return comContexto(banco, comoOperador(operador), async (tx) => {
    const [existe] = await tx
      .update(contatos)
      .set({ silenciadoAte: null })
      .where(eq(contatos.id, contatoId))
      .returning({ id: contatos.id });
    if (existe === undefined) return false;

    await fecharSuspeita(tx, operador, contatoId, 'dispensada', porque);
    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.liberou_contato',
      alvo: { tipo: 'contato', id: contatoId },
      metadata: { motivo: porque },
    });
    return true;
  });
}
