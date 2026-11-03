import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto } from './contexto';
import type { Operador } from './acesso-operador';
import { TENTATIVAS_POR_CODIGO } from './codigos';
import { conversaMensagens, contatos, linksMagicos, users, usuariosContas } from './schema/index';

/**
 * O que o operador precisa para destravar alguém — e as ações que destravam.
 *
 * **Tudo aqui roda como `sistema`, e isso é mais seguro que o contrário.** A
 * tentação seria dar ao papel `operador` um `grant select` por coluna em
 * `links_magicos`, como `conexoes_meta` faz com o token. Mas `links_magicos`
 * **é** a tabela de credencial: o resumo do link e o do código de seis números
 * moram nela. Nenhum papel de cliente ou operador tem grant ali desde a
 * migration 0002, e manter assim quer dizer que não existe consulta
 * improvisada que alcance aquelas colunas — nem por engano, nem por um
 * `select *` escrito com pressa. A porta é esta função, que devolve só o que
 * diagnostica e nunca o segredo.
 *
 * O que não muda: **quem agiu é o operador**, e é o id dele que vai para o
 * `audit_log`, na mesma transação.
 */

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}

export type EstadoDaEntrada = {
  /** O pedido de entrada mais recente, se houver algum vivo. */
  pedido?: {
    finalidade: string;
    criadoEm: Date;
    expiraEm: Date;
    usado: boolean;
    tentativas: number;
    /** Na quinta tentativa a linha morre: nem o código certo entra mais. */
    esgotado: boolean;
  };
  /**
   * Até quando dá para mandar texto livre pelo WhatsApp.
   *
   * A Cloud API só entrega texto livre dentro de 24 horas da última mensagem
   * **da pessoa**. Fora disso só template aprovado, e o único que existe é o
   * de código de verificação — que não carrega texto. Sem este dado a tela
   * deixaria o operador escrever e descobrir depois que não chegou.
   */
  janelaAbertaAte?: Date;
  ultimaFalaDaPessoa?: Date;
};

/**
 * **Não recebe operador e não audita**, pelo mesmo motivo do enriquecimento da
 * carteira: não é um acesso novo, é a composição da tela de uma conta — e essa
 * tela já gravou `operador.leu_conta` ao abrir. Uma segunda linha por bloco
 * faria abrir uma conta virar meia dúzia de registros que não respondem nada
 * além do que o primeiro respondeu, e trilha afogada em ruído é trilha que
 * ninguém lê.
 */
export async function estadoDaEntrada(banco: Banco, contatoId: string): Promise<EstadoDaEntrada> {
  return comContexto(banco, { papel: 'sistema', motivo: 'diagnosticar entrada' }, async (tx) => {
    const [pedido] = await tx
      .select({
        finalidade: linksMagicos.finalidade,
        criadoEm: linksMagicos.criadoEm,
        expiraEm: linksMagicos.expiraEm,
        usadoEm: linksMagicos.usadoEm,
        tentativas: linksMagicos.tentativas,
      })
      .from(linksMagicos)
      .where(eq(linksMagicos.contatoId, contatoId))
      .orderBy(desc(linksMagicos.criadoEm))
      .limit(1);

    const [ultima] = await tx
      .select({ criadoEm: conversaMensagens.criadoEm })
      .from(conversaMensagens)
      .where(and(eq(conversaMensagens.contatoId, contatoId), eq(conversaMensagens.papel, 'pessoa')))
      .orderBy(desc(conversaMensagens.criadoEm))
      .limit(1);

    return {
      ...(pedido === undefined
        ? {}
        : {
            pedido: {
              finalidade: pedido.finalidade,
              criadoEm: pedido.criadoEm,
              expiraEm: pedido.expiraEm,
              usado: pedido.usadoEm !== null,
              tentativas: pedido.tentativas,
              esgotado: pedido.tentativas >= TENTATIVAS_POR_CODIGO,
            },
          }),
      ...(ultima === undefined
        ? {}
        : {
            ultimaFalaDaPessoa: ultima.criadoEm,
            janelaAbertaAte: new Date(ultima.criadoEm.getTime() + 24 * 3_600_000),
          }),
    };
  });
}

/**
 * Queima os pedidos de entrada vivos do contato.
 *
 * **Não "zera as tentativas", e a diferença é de segurança.** Zerar faria das
 * cinco tentativas do ADR-0015 §3 um limite de brinquedo: bastaria pedir ao
 * operador para reabrir. Queimar invalida o que existe e obriga a pessoa a
 * pedir um código novo — que chega no WhatsApp dela, que é a prova de
 * identidade. O operador destrava o caminho; ele não entrega a chave.
 */
export async function destravarEntrada(
  banco: Banco,
  operador: Operador,
  {
    contatoId,
    accountId,
    motivo,
  }: { contatoId: string; accountId?: string | undefined; motivo: string },
): Promise<number> {
  if (motivo.trim() === '') throw new Error('destravar a entrada exige motivo escrito');

  return comContexto(banco, { papel: 'sistema', motivo: 'destravar entrada' }, async (tx) => {
    const queimados = await tx
      .update(linksMagicos)
      .set({ usadoEm: new Date() })
      .where(
        and(
          eq(linksMagicos.contatoId, contatoId),
          isNull(linksMagicos.usadoEm),
          gt(linksMagicos.expiraEm, new Date()),
        ),
      )
      .returning({ id: linksMagicos.id });

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.destravou_entrada',
      alvo: { tipo: 'contato', id: contatoId },
      ...(accountId === undefined ? {} : { accountId }),
      metadata: { motivo: motivo.trim(), queimados: queimados.length },
    });

    return queimados.length;
  });
}

export type CorrecaoDeCadastro = {
  nome?: string | undefined;
  email?: string | undefined;
  cpfCnpj?: string | undefined;
};

/**
 * Os três campos que a correção alcança — **em valor, não só em tipo**.
 *
 * O tipo acima some em tempo de execução, e `mudanca` vem de uma server
 * action, ou seja, da rede. Montar o `set` com `Object.fromEntries` do que
 * chegou faria qualquer coluna de `users` ser alcançável por um corpo de
 * requisição forjado: `papel` promoveria um cliente a administrador, e
 * `bloqueadoEm` desfaria um bloqueio sem passar por `usuario.bloqueado`.
 *
 * A lista é a guarda. Ela roda sobre as chaves **permitidas**, nunca sobre as
 * recebidas — a diferença entre filtrar o que chegou e escolher o que sai é
 * que a segunda não tem como deixar passar uma chave que ninguém previu.
 */
const CAMPOS_CORRIGIVEIS = ['nome', 'email', 'cpfCnpj'] as const;

/**
 * Corrige o cadastro de um cliente.
 *
 * **O cliente não consegue fazer isto sozinho**: o portal manda "fale com a
 * equipe" (`ControlesDaConta.tsx:88`). Sem este caminho, CPF digitado errado é
 * um cliente que não consegue pagar e não tem a quem recorrer — e a cobrança
 * só descobre o erro na primeira tentativa de PIX.
 *
 * O que mudou vai para o `audit_log`, com o valor **anterior** ao lado: sem o
 * anterior, a trilha diz que alguém mexeu e não diz no quê.
 */
export async function corrigirCadastro(
  banco: Banco,
  operador: Operador,
  {
    userId,
    accountId,
    mudanca,
    motivo,
  }: {
    userId: string;
    accountId?: string | undefined;
    mudanca: CorrecaoDeCadastro;
    motivo: string;
  },
): Promise<boolean> {
  if (motivo.trim() === '') throw new Error('corrigir o cadastro exige motivo escrito');

  const campos = CAMPOS_CORRIGIVEIS.flatMap((campo) => {
    const valor = mudanca[campo];
    return typeof valor === 'string' && valor.trim() !== '' ? [[campo, valor.trim()] as const] : [];
  });
  if (campos.length === 0) return false;

  return comContexto(banco, { papel: 'sistema', motivo: 'corrigir cadastro' }, async (tx) => {
    const [antes] = await tx
      .select({ nome: users.nome, email: users.email, cpfCnpj: users.cpfCnpj })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.papel, 'cliente')))
      .limit(1);
    if (antes === undefined) return false;

    await tx
      .update(users)
      .set(Object.fromEntries(campos))
      .where(and(eq(users.id, userId), eq(users.papel, 'cliente')));

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.corrigiu_cadastro',
      alvo: { tipo: 'user', id: userId },
      ...(accountId === undefined ? {} : { accountId }),
      metadata: {
        motivo: motivo.trim(),
        campos: campos.map(([campo]) => campo),
        // O valor anterior, nunca o novo: o novo está na tabela, e o anterior
        // só existe aqui depois de sobrescrito.
        antes: Object.fromEntries(
          campos.map(([campo]) => [campo, antes[campo as keyof typeof antes]]),
        ),
      },
    });

    return true;
  });
}

export type FalaNaConversa = {
  id: string;
  papel: 'pessoa' | 'agente';
  texto: string;
  criadoEm: Date;
};

/**
 * A conversa de um contato, como o operador a lê.
 *
 * Audita — é dado de cliente, e dos mais sensíveis: o que a pessoa escreveu.
 * `acesso-operador.ts` impõe que leitura e registro andem juntos, e esta não
 * é exceção.
 */
export async function conversaDoContato(
  banco: Banco,
  operador: Operador,
  {
    contatoId,
    accountId,
    limite = 80,
  }: { contatoId: string; accountId?: string | undefined; limite?: number },
): Promise<FalaNaConversa[]> {
  return comContexto(banco, { papel: operador.papel, userId: operador.id }, async (tx) => {
    const linhas = await tx
      .select({
        id: conversaMensagens.id,
        papel: conversaMensagens.papel,
        texto: conversaMensagens.texto,
        criadoEm: conversaMensagens.criadoEm,
      })
      .from(conversaMensagens)
      .where(eq(conversaMensagens.contatoId, contatoId))
      .orderBy(desc(conversaMensagens.criadoEm))
      .limit(limite);

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.leu_conversa',
      alvo: { tipo: 'contato', id: contatoId },
      ...(accountId === undefined ? {} : { accountId }),
      metadata: { falas: linhas.length },
    });

    return linhas.reverse();
  });
}

/**
 * Grava no histórico que a equipe falou, e registra quem falou.
 *
 * **Grava, não envia.** O envio é da borda que tem a configuração do WhatsApp;
 * separar os dois é o que permite gravar a fala mesmo quando a Meta recusa, em
 * vez de a mensagem existir no telefone da pessoa e não no histórico que o
 * agente lê depois.
 *
 * O papel gravado é `agente`, e não um terceiro valor, por um motivo prático:
 * o histórico é lido pelo modelo, e um papel novo seria um papel que ele não
 * sabe interpretar. O texto já diz de quem é — a mensagem começa dizendo que
 * quem fala é a equipe.
 */
export async function registrarFalaDaEquipe(
  banco: Banco,
  operador: Operador,
  {
    contatoId,
    accountId,
    texto,
    mensagemId,
  }: {
    contatoId: string;
    accountId?: string | undefined;
    texto: string;
    /** O id que a Meta devolveu. Com ele, a aba Suporte mostra se chegou e se foi lida. */
    mensagemId?: string | undefined;
  },
): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'fala da equipe' }, async (tx) => {
    // `operadorId` é o que separa "Ana, da equipe" de "o agente" na aba
    // Suporte (migration 0015). O papel continua `agente`, pelo motivo acima.
    await tx.insert(conversaMensagens).values({
      contatoId,
      papel: 'agente',
      texto,
      operadorId: operador.id,
      mensagemId: mensagemId ?? null,
      entrega: mensagemId === undefined ? null : 'enviada',
    });
    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.mandou_mensagem',
      alvo: { tipo: 'contato', id: contatoId },
      ...(accountId === undefined ? {} : { accountId }),
      metadata: { caracteres: texto.length },
    });
  });
}

/** O contato e o telefone de uma conta, para o painel saber com quem falar. */
export async function contatoDaConta(
  banco: Banco,
  accountId: string,
): Promise<{ contatoId: string; telefone: string; userId: string | null } | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'achar o contato da conta' },
    async (tx) => {
      const [linha] = await tx
        .select({ contatoId: contatos.id, telefone: contatos.telefone, userId: contatos.userId })
        .from(contatos)
        .innerJoin(usuariosContas, eq(usuariosContas.userId, contatos.userId))
        .where(eq(usuariosContas.accountId, accountId))
        .limit(1);
      return linha;
    },
  );
}
