import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Banco } from './client';
import { comContexto } from './contexto';
import { linksMagicos, users, usuariosContas } from './schema/index';

/**
 * Link mágico: criar, e trocar por sessão uma vez só.
 *
 * O ADR-0014 §4 lista quatro regras, e as quatro moram aqui porque espalhá-las
 * entre quem chama é como uma delas some. **O código em claro existe só no
 * retorno de `criarLink` e na URL que o agente manda** — o banco guarda o
 * resumo, e é isso que faz um vazamento de banco não entregar link utilizável.
 */

/** O que cada link destrava. Link de conectar conta não serve de chave mestra. */
export type FinalidadeDoLink = 'cadastro' | 'entrar' | 'conectar_conta' | 'revisar_briefing';

/** 15 minutos. Curto porque o link é credencial e chega por um canal que fica no aparelho. */
const VALIDADE_PADRAO_EM_MINUTOS = 15;

/**
 * 32 bytes de CSPRNG, em base64url: 256 bits de entropia, 43 caracteres.
 *
 * Base64url e não hex porque o código vai numa URL que a pessoa recebe no
 * WhatsApp — hex gastaria 64 caracteres para a mesma força, e link comprido
 * quebra em duas linhas no aparelho.
 */
function sortearCodigo(): string {
  return randomBytes(32).toString('base64url');
}

export function resumoDe(codigo: string): string {
  return createHash('sha256').update(codigo).digest('hex');
}

export type LinkCriado = {
  /** Em claro. Não é persistido em lugar nenhum — some quando esta função retorna. */
  codigo: string;
  expiraEm: Date;
};

export async function criarLink(
  banco: Banco,
  {
    userId,
    accountId,
    finalidade,
    validadeEmMinutos = VALIDADE_PADRAO_EM_MINUTOS,
  }: {
    userId: string;
    accountId?: string;
    finalidade: FinalidadeDoLink;
    validadeEmMinutos?: number;
  },
): Promise<LinkCriado> {
  const codigo = sortearCodigo();
  const expiraEm = new Date(Date.now() + validadeEmMinutos * 60_000);

  await comContexto(banco, { papel: 'sistema', motivo: 'criar link mágico' }, async (tx) => {
    await tx.insert(linksMagicos).values({
      resumo: resumoDe(codigo),
      userId,
      ...(accountId !== undefined ? { accountId } : {}),
      finalidade,
      expiraEm,
    });
  });

  return { codigo, expiraEm };
}

export type LinkTrocado =
  | { ok: true; userId: string; accountId: string | null; finalidade: FinalidadeDoLink }
  | { ok: false; motivo: 'inexistente' | 'expirado' | 'ja_usado' | 'finalidade_errada' };

/**
 * Troca o código por uma sessão, e **queima o código**.
 *
 * O `update ... where usado_em is null` é o que torna a troca atômica: duas
 * requisições com o mesmo código disputam a mesma linha, e só uma atualiza.
 * Conferir antes e marcar depois deixaria uma janela em que as duas passam —
 * e a janela é justamente o que alguém com o link na mão exploraria.
 *
 * `finalidadeEsperada` é obrigatória: quem valida precisa dizer para que o
 * link serve, senão um link de cadastro abriria a tela de cobranças.
 */
export async function trocarLinkPorSessao(
  banco: Banco,
  { codigo, finalidadeEsperada }: { codigo: string; finalidadeEsperada: FinalidadeDoLink },
): Promise<LinkTrocado> {
  const resumo = resumoDe(codigo);

  return comContexto(banco, { papel: 'sistema', motivo: 'trocar link mágico' }, async (tx) => {
    const [link] = await tx.select().from(linksMagicos).where(eq(linksMagicos.resumo, resumo));

    if (link === undefined) return { ok: false, motivo: 'inexistente' };
    if (link.usadoEm !== null) return { ok: false, motivo: 'ja_usado' };
    if (link.expiraEm.getTime() <= Date.now()) return { ok: false, motivo: 'expirado' };
    if (link.finalidade !== finalidadeEsperada) return { ok: false, motivo: 'finalidade_errada' };

    const queimados = await tx
      .update(linksMagicos)
      .set({ usadoEm: new Date() })
      .where(and(eq(linksMagicos.id, link.id), isNull(linksMagicos.usadoEm)))
      .returning({ id: linksMagicos.id });

    // Perdeu a corrida com outra requisição que usou o mesmo código.
    if (queimados.length === 0) return { ok: false, motivo: 'ja_usado' };

    return {
      ok: true,
      userId: link.userId,
      accountId: link.accountId,
      finalidade: link.finalidade as FinalidadeDoLink,
    };
  });
}

export type LinkConferido =
  | {
      ok: true;
      userId: string;
      accountId: string | null;
      nome: string | null;
      telefone: string | null;
    }
  | { ok: false; motivo: 'inexistente' | 'expirado' | 'ja_usado' | 'finalidade_errada' };

/**
 * Confere o código **sem queimar**.
 *
 * Existe porque abrir a tela e enviar o formulário são dois momentos: quem
 * toca no link precisa ver o formulário, e quem fecha a aba sem preencher não
 * pode perder o link. A queima acontece no envio, com `trocarLinkPorSessao` —
 * e é lá que ela precisa ser atômica, porque é lá que a sessão nasce.
 *
 * Devolve o nome e o telefone junto porque é o que o formulário pré-preenche
 * (RF-58), e buscá-los em outra consulta custaria uma ida a mais ao banco
 * para o mesmo dado.
 */
export async function conferirLink(
  banco: Banco,
  { codigo, finalidadeEsperada }: { codigo: string; finalidadeEsperada: FinalidadeDoLink },
): Promise<LinkConferido> {
  const resumo = resumoDe(codigo);

  return comContexto(banco, { papel: 'sistema', motivo: 'conferir link mágico' }, async (tx) => {
    const [link] = await tx.select().from(linksMagicos).where(eq(linksMagicos.resumo, resumo));

    if (link === undefined) return { ok: false, motivo: 'inexistente' };
    if (link.usadoEm !== null) return { ok: false, motivo: 'ja_usado' };
    if (link.expiraEm.getTime() <= Date.now()) return { ok: false, motivo: 'expirado' };
    if (link.finalidade !== finalidadeEsperada) return { ok: false, motivo: 'finalidade_errada' };

    const [usuario] = await tx
      .select({ nome: users.nome, telefone: users.telefone })
      .from(users)
      .where(eq(users.id, link.userId))
      .limit(1);

    return {
      ok: true,
      userId: link.userId,
      accountId: link.accountId,
      nome: usuario?.nome ?? null,
      telefone: usuario?.telefone ?? null,
    };
  });
}

/** Apaga o que já venceu. Roda em cron — expirado não é estado de leitura, é lixo. */
export async function limparLinksVencidos(banco: Banco): Promise<number> {
  return comContexto(banco, { papel: 'sistema', motivo: 'limpar links vencidos' }, async (tx) => {
    const apagados = await tx
      .delete(linksMagicos)
      .where(sql`${linksMagicos.expiraEm} < now()`)
      .returning({ id: linksMagicos.id });
    return apagados.length;
  });
}

/**
 * Quem é o dono deste número, e a quais negócios ele tem acesso.
 *
 * É a **camada 1** do ADR-0014 §6: a conta vem do número, nunca da conversa.
 * Roda como `sistema` porque o webhook chega sem sessão — e essa é a única
 * janela de papel amplo do produto, então ela não faz mais nada além disto.
 */
export type DonoDoNumero = {
  userId: string;
  nome: string | null;
  cadastroCompleto: boolean;
  bloqueado: boolean;
  contas: string[];
};

export async function quemE(banco: Banco, telefone: string): Promise<DonoDoNumero | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'resolver número' }, async (tx) => {
    const [usuario] = await tx.select().from(users).where(eq(users.telefone, telefone)).limit(1);
    if (usuario === undefined) return undefined;

    const vinculos = await tx
      .select({ accountId: usuariosContas.accountId })
      .from(usuariosContas)
      .where(eq(usuariosContas.userId, usuario.id));

    return {
      userId: usuario.id,
      nome: usuario.nome,
      cadastroCompleto: usuario.cadastroCompletoEm !== null,
      bloqueado: usuario.bloqueadoEm !== null,
      contas: vinculos.map((v) => v.accountId),
    };
  });
}

/**
 * Cria o usuário de um número que nunca falou com a gente.
 *
 * Sem conta e sem cadastro: a conversa é livre (RF-59), e o negócio só nasce
 * quando a pessoa preenche o cadastro. Idempotente por telefone, porque a
 * reentrega da Meta pode trazer a mesma primeira mensagem duas vezes.
 */
export async function criarUsuarioDoNumero(
  banco: Banco,
  { telefone, nome }: { telefone: string; nome?: string | undefined },
): Promise<string> {
  return comContexto(banco, { papel: 'sistema', motivo: 'primeiro contato' }, async (tx) => {
    const [criado] = await tx
      .insert(users)
      .values({
        id: sql`gen_random_uuid()`,
        papel: 'cliente',
        telefone,
        // Sem e-mail: ele vem no cadastro. String vazia colidiria no índice
        // `users_email_unico` já no segundo cliente — foi assim que o vão
        // apareceu, num teste com dois números.
        ...(nome !== undefined ? { nome } : {}),
      })
      .onConflictDoNothing()
      .returning({ id: users.id });

    if (criado !== undefined) return criado.id;

    const [existente] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.telefone, telefone))
      .limit(1);

    if (existente === undefined) throw new Error(`número ${telefone} não criou nem existe`);
    return existente.id;
  });
}

/**
 * Comparação em tempo constante para códigos de mesmo tamanho.
 *
 * Exportada porque quem compara código fora daqui comete o erro de usar `===`,
 * que vaza pelo tempo quantos bytes iniciais coincidiram.
 */
export function codigosConferem(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
