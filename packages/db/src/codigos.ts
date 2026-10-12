import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { and, eq, gt, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import type { Banco } from './client';
import { comContexto } from './contexto';
import { criarUsuarioEConta } from './identidade';
import { codigosConferem, resumoDe } from './links';
import { contatos, linksMagicos, usuariosContas, verificacoesDeTelefone } from './schema/index';

/**
 * O código de seis números pelo WhatsApp — ADR-0015.
 *
 * Seis dígitos têm cerca de 20 bits, e o link tem 256. A diferença não é de
 * grau, é de categoria, e as guardas do ADR-0015 §3 moram **todas aqui**,
 * porque guarda espalhada entre quem chama é guarda que some:
 *
 *   cerco ao pedido       a conferência é sempre contra um `id` só
 *   cinco tentativas      `update … returning`, contadas no banco
 *   tempo constante       `codigosConferem` sobre os resumos
 *   queima compartilhada  a mesma linha do link, o mesmo `usado_em`
 *   pedido fantasma       número sem conta recebe um `id` com a mesma forma
 *   reenvio que mata      o pedido novo queima o anterior antes de nascer
 *
 * E o limite de pedidos por número, que o ADR-0015 deixou em memória de
 * processo (Risco 4), passa a ser contado no banco também.
 */

export const TENTATIVAS_POR_CODIGO = 5;
const VALIDADE_EM_MINUTOS = 15;
const PEDIDOS_NA_JANELA = 3;
const JANELA_EM_MINUTOS = 10;
/** Quanto tempo depois de conferir o código a pessoa tem para terminar o cadastro. */
const PRAZO_PARA_CONCLUIR_EM_MINUTOS = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `randomInt` é CSPRNG e uniforme; `Math.random` não é nenhum dos dois. */
function sortearSeisDigitos(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/**
 * O `id` entra como sal: dois códigos iguais em linhas diferentes viram
 * resumos diferentes (o motivo de a coluna não ser `unique` está na 0006).
 */
function resumoDoCodigo(id: string, codigo: string): string {
  return createHash('sha256').update(`${id}:${codigo}`).digest('hex');
}

const minutosAtras = (minutos: number) => new Date(Date.now() - minutos * 60_000);

// ---------------------------------------------------------------------------
// Entrar
// ---------------------------------------------------------------------------

export type PedidoDeEntrada = {
  /** Vai no cookie de cerco. Existe sempre — inclusive para quem não tem conta. */
  pedidoId: string;
  /** Em claro, para o envio. Ausente no pedido fantasma: não há para quem mandar. */
  codigo?: string;
  /** Para onde mandar: o número como está no contato, que é a grafia da Meta. */
  para?: string;
};

/**
 * Abre um pedido de entrada para o telefone e devolve o código a mandar.
 *
 * **Quem não tem conta recebe um pedido com a mesma forma** (ADR-0015 §3,
 * "pedido fantasma"): um `id` que não aponta para linha nenhuma, e nada para
 * enviar. Quem passa do limite de pedidos recebe o mesmo fantasma. Do lado de
 * fora, os três casos são indistinguíveis — e é isso que impede a tela de
 * virar o conferidor de quem é cliente da Marketize.
 */
export async function pedirCodigoDeEntrada(
  banco: Banco,
  /**
   * As grafias do número digitado (`grafiasDoNumero`): o celular brasileiro
   * pode estar no contato com ou sem o 9, conforme o WhatsApp o entregou.
   */
  grafias: string[],
): Promise<PedidoDeEntrada> {
  return comContexto(banco, { papel: 'sistema', motivo: 'pedir código de entrada' }, async (tx) => {
    const fantasma = { pedidoId: randomUUID() };

    if (grafias.length === 0) return fantasma;
    const [contato] = await tx
      .select({ id: contatos.id, userId: contatos.userId, telefone: contatos.telefone })
      .from(contatos)
      .where(inArray(contatos.telefone, grafias))
      .limit(1);
    if (contato === undefined || contato.userId === null) return fantasma;

    const [{ recentes } = { recentes: 0 }] = await tx
      .select({ recentes: sql<number>`count(*)::int` })
      .from(linksMagicos)
      .where(
        and(
          eq(linksMagicos.contatoId, contato.id),
          isNotNull(linksMagicos.resumoDoCodigo),
          gt(linksMagicos.criadoEm, minutosAtras(JANELA_EM_MINUTOS)),
        ),
      );
    if (recentes >= PEDIDOS_NA_JANELA) return fantasma;

    // Reenviar mata o anterior: sem isso, cada reenvio daria mais cinco
    // tentativas, e haveria N códigos vivos contra o mesmo número. Só os
    // pedidos com código — o link que o agente mandou na conversa continua.
    await tx
      .update(linksMagicos)
      .set({ usadoEm: new Date() })
      .where(
        and(
          eq(linksMagicos.contatoId, contato.id),
          isNotNull(linksMagicos.resumoDoCodigo),
          isNull(linksMagicos.usadoEm),
        ),
      );

    const pedidoId = randomUUID();
    const codigo = sortearSeisDigitos();
    await tx.insert(linksMagicos).values({
      id: pedidoId,
      // A metade "link" da linha (ADR-0015 §1). O modelo de autenticação da
      // Meta não carrega link, então este nunca é enviado — mas a coluna é
      // obrigatória, e um valor sorteado de 256 bits não abre nada.
      resumo: resumoDe(randomBytes(32).toString('base64url')),
      resumoDoCodigo: resumoDoCodigo(pedidoId, codigo),
      contatoId: contato.id,
      finalidade: 'entrar',
      expiraEm: new Date(Date.now() + VALIDADE_EM_MINUTOS * 60_000),
    });

    return { pedidoId, codigo, para: contato.telefone };
  });
}

export type EntradaPorCodigo = { ok: true; contatoId: string } | { ok: false };

/**
 * Confere o código **contra um pedido só**, e queima a linha se conferir.
 *
 * A falha é uma só, sem motivo: código errado, vencido, esgotado, já usado ou
 * pedido fantasma respondem igual. Um "tentativas esgotadas" que o fantasma
 * nunca dissesse seria o conferidor de clientes de volta, pela porta dos
 * fundos.
 */
export async function entrarComCodigoDigitado(
  banco: Banco,
  { pedidoId, codigo }: { pedidoId: string; codigo: string },
): Promise<EntradaPorCodigo> {
  if (!UUID.test(pedidoId) || !/^\d{6}$/.test(codigo)) return { ok: false };

  return comContexto(banco, { papel: 'sistema', motivo: 'entrar com código' }, async (tx) => {
    // A tentativa é contada **antes** de conferir, e no mesmo comando que
    // decide se ainda há tentativa. Conferir e depois incrementar deixaria
    // dez requisições paralelas passarem todas pela conferência.
    const [linha] = await tx
      .update(linksMagicos)
      .set({ tentativas: sql`${linksMagicos.tentativas} + 1` })
      .where(
        and(
          eq(linksMagicos.id, pedidoId),
          eq(linksMagicos.finalidade, 'entrar'),
          isNotNull(linksMagicos.resumoDoCodigo),
          isNull(linksMagicos.usadoEm),
          gt(linksMagicos.expiraEm, new Date()),
          lt(linksMagicos.tentativas, TENTATIVAS_POR_CODIGO),
        ),
      )
      .returning({
        resumoDoCodigo: linksMagicos.resumoDoCodigo,
        contatoId: linksMagicos.contatoId,
      });

    if (linha === undefined || linha.resumoDoCodigo === null) return { ok: false };
    if (!codigosConferem(resumoDoCodigo(pedidoId, codigo), linha.resumoDoCodigo)) {
      return { ok: false };
    }

    // A queima é a mesma do link: quem perde a corrida não entra.
    const queimados = await tx
      .update(linksMagicos)
      .set({ usadoEm: new Date() })
      .where(and(eq(linksMagicos.id, pedidoId), isNull(linksMagicos.usadoEm)))
      .returning({ id: linksMagicos.id });

    return queimados.length === 0 ? { ok: false } : { ok: true, contatoId: linha.contatoId };
  });
}

// ---------------------------------------------------------------------------
// Cadastro pelo site
// ---------------------------------------------------------------------------

export type PedidoDeCadastro =
  | { limitado: false; verificacaoId: string; codigo: string }
  /** Muitos pedidos para o número em dez minutos. Vale para qualquer número, então não revela nada. */
  | { limitado: true };

/**
 * Abre a verificação do número para o cadastro pelo site.
 *
 * Aqui não há fantasma: o código vai para qualquer número, tenha conta ou não
 * — quem já é cliente e prova o número entra na conta que já tem
 * (`cadastrarPeloSite`). Nenhuma resposta depende de o número ser nosso.
 */
export async function pedirCodigoDeCadastro(
  banco: Banco,
  telefone: string,
): Promise<PedidoDeCadastro> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'pedir código de cadastro' },
    async (tx) => {
      const [{ recentes } = { recentes: 0 }] = await tx
        .select({ recentes: sql<number>`count(*)::int` })
        .from(verificacoesDeTelefone)
        .where(
          and(
            eq(verificacoesDeTelefone.telefone, telefone),
            gt(verificacoesDeTelefone.criadaEm, minutosAtras(JANELA_EM_MINUTOS)),
          ),
        );
      if (recentes >= PEDIDOS_NA_JANELA) return { limitado: true };

      await tx
        .update(verificacoesDeTelefone)
        .set({ usadaEm: new Date() })
        .where(
          and(
            eq(verificacoesDeTelefone.telefone, telefone),
            isNull(verificacoesDeTelefone.usadaEm),
          ),
        );

      const verificacaoId = randomUUID();
      const codigo = sortearSeisDigitos();
      await tx.insert(verificacoesDeTelefone).values({
        id: verificacaoId,
        telefone,
        resumoDoCodigo: resumoDoCodigo(verificacaoId, codigo),
        expiraEm: new Date(Date.now() + VALIDADE_EM_MINUTOS * 60_000),
      });

      return { limitado: false, verificacaoId, codigo };
    },
  );
}

/**
 * Grava o número como a Meta o reconheceu no envio do código.
 *
 * No Brasil, o `wa_id` de muitos celulares vem sem o 9. O contato que o
 * cadastro cria precisa ter a mesma grafia que o webhook vai entregar quando
 * a pessoa falar com o agente — senão ela vira dois contatos, e o agente não
 * a reconhece como cliente.
 */
export async function confirmarTelefoneDaVerificacao(
  banco: Banco,
  { verificacaoId, telefone }: { verificacaoId: string; telefone: string },
): Promise<void> {
  if (!UUID.test(verificacaoId)) return;
  await comContexto(banco, { papel: 'sistema', motivo: 'confirmar telefone' }, async (tx) => {
    await tx
      .update(verificacoesDeTelefone)
      .set({ telefone })
      .where(
        and(eq(verificacoesDeTelefone.id, verificacaoId), isNull(verificacoesDeTelefone.usadaEm)),
      );
  });
}

export type CodigoDeCadastroConferido = { ok: true; telefone: string } | { ok: false };

/** As mesmas guardas da entrada: cerco, cinco tentativas no banco, tempo constante. */
export async function conferirCodigoDeCadastro(
  banco: Banco,
  { verificacaoId, codigo }: { verificacaoId: string; codigo: string },
): Promise<CodigoDeCadastroConferido> {
  if (!UUID.test(verificacaoId) || !/^\d{6}$/.test(codigo)) return { ok: false };

  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'conferir código de cadastro' },
    async (tx) => {
      const [linha] = await tx
        .update(verificacoesDeTelefone)
        .set({ tentativas: sql`${verificacoesDeTelefone.tentativas} + 1` })
        .where(
          and(
            eq(verificacoesDeTelefone.id, verificacaoId),
            isNull(verificacoesDeTelefone.usadaEm),
            gt(verificacoesDeTelefone.expiraEm, new Date()),
            lt(verificacoesDeTelefone.tentativas, TENTATIVAS_POR_CODIGO),
          ),
        )
        .returning({
          resumoDoCodigo: verificacoesDeTelefone.resumoDoCodigo,
          telefone: verificacoesDeTelefone.telefone,
        });

      if (linha === undefined) return { ok: false };
      if (!codigosConferem(resumoDoCodigo(verificacaoId, codigo), linha.resumoDoCodigo)) {
        return { ok: false };
      }

      await tx
        .update(verificacoesDeTelefone)
        .set({ conferidaEm: sql`coalesce(${verificacoesDeTelefone.conferidaEm}, now())` })
        .where(eq(verificacoesDeTelefone.id, verificacaoId));

      return { ok: true, telefone: linha.telefone };
    },
  );
}

export class VerificacaoInvalida extends Error {
  override readonly name = 'VerificacaoInvalida';
  constructor() {
    super('a verificação do número não está conferida, venceu ou já foi usada');
  }
}

export class EmailJaCadastrado extends Error {
  override readonly name = 'EmailJaCadastrado';
  constructor() {
    super('o e-mail já pertence a outro cadastro');
  }
}

export type CadastroPeloSite = { userId: string; accountId: string; novo: boolean };

/**
 * O cadastro pelo site — **uma transação só**, e só com o número provado.
 *
 * A verificação é queimada no mesmo `update` que confere que ela foi
 * conferida, e tudo o mais acontece dentro da mesma transação: e-mail
 * repetido desfaz até a queima, e a pessoa tenta de novo com outro.
 *
 * Quem **já tem conta** e provou o número entra na conta que já existe, sem
 * criar outra: o código provou que o número é dele, então não há o que
 * esconder — e criar um segundo negócio por engano é pior que entrar.
 */
export async function cadastrarPeloSite(
  banco: Banco,
  dados: {
    verificacaoId: string;
    nome: string;
    email: string;
    cpfCnpj: string;
    nomeDaEmpresa: string;
  },
): Promise<CadastroPeloSite> {
  if (!UUID.test(dados.verificacaoId)) throw new VerificacaoInvalida();

  try {
    return await comContexto(
      banco,
      { papel: 'sistema', motivo: 'cadastro pelo site' },
      async (tx) => {
        const [verificacao] = await tx
          .update(verificacoesDeTelefone)
          .set({ usadaEm: new Date() })
          .where(
            and(
              eq(verificacoesDeTelefone.id, dados.verificacaoId),
              isNull(verificacoesDeTelefone.usadaEm),
              gt(verificacoesDeTelefone.conferidaEm, minutosAtras(PRAZO_PARA_CONCLUIR_EM_MINUTOS)),
            ),
          )
          .returning({ telefone: verificacoesDeTelefone.telefone });
        if (verificacao === undefined) throw new VerificacaoInvalida();

        const [existente] = await tx
          .select({ id: contatos.id, userId: contatos.userId })
          .from(contatos)
          .where(eq(contatos.telefone, verificacao.telefone))
          .limit(1);

        if (existente !== undefined && existente.userId !== null) {
          const [vinculo] = await tx
            .select({ accountId: usuariosContas.accountId })
            .from(usuariosContas)
            .where(eq(usuariosContas.userId, existente.userId))
            .orderBy(usuariosContas.criadoEm)
            .limit(1);
          if (vinculo !== undefined) {
            return { userId: existente.userId, accountId: vinculo.accountId, novo: false };
          }
        }

        let contatoId = existente?.id;
        if (contatoId === undefined) {
          const [criado] = await tx
            .insert(contatos)
            .values({ telefone: verificacao.telefone, nomeDoPerfil: dados.nome })
            .returning({ id: contatos.id });
          if (criado === undefined) throw new Error('contato não foi criado');
          contatoId = criado.id;
        }

        const feito = await criarUsuarioEConta(tx, {
          contatoId,
          nome: dados.nome,
          email: dados.email,
          cpfCnpj: dados.cpfCnpj,
          nomeDaEmpresa: dados.nomeDaEmpresa,
        });
        return { ...feito, novo: true };
      },
    );
  } catch (erro) {
    if (violouEmailUnico(erro)) throw new EmailJaCadastrado();
    throw erro;
  }
}

/** O Drizzle embrulha o erro do Postgres em `cause`; a busca desce a corrente. */
function violouEmailUnico(erro: unknown): boolean {
  let atual: unknown = erro;
  for (let i = 0; i < 10 && atual !== undefined && atual !== null; i += 1) {
    const { code, constraint_name } = atual as { code?: unknown; constraint_name?: unknown };
    if (code === '23505' && constraint_name === 'users_email_unico') return true;
    atual = atual instanceof Error ? atual.cause : undefined;
  }
  return false;
}
