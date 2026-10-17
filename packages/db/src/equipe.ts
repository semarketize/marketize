import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Ator } from '@marketize/core/audit';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import type { Banco } from './client';
import { comContexto, type BancoComContexto } from './contexto';
import { exigirAdmin, type Operador } from './acesso-operador';
import { auditLog, credenciaisDeOperador, users } from './schema/index';

/**
 * Quem da Marketize tem acesso ao painel — a tela `/usuarios`.
 *
 * **A leitura acontece em dois papéis, e isso é o ponto do módulo.** A lista de
 * pessoas sai como `operador`, auditada. O diagnóstico da credencial — se a
 * senha do provisionamento já foi trocada, quantas tentativas erradas, até
 * quando está travada — sai como `sistema`, porque
 * `credenciais_de_operador` **não tem grant para operador nenhum** (migration
 * 0004): é tabela de credencial, como `links_magicos`.
 *
 * Rodar como `sistema` aqui é *mais* seguro que dar o grant, pelo mesmo
 * argumento de `suporte.ts`: a porta é a função, que devolve diagnóstico e
 * nunca o segredo. `senha_hash` não aparece no tipo de retorno, então não há
 * caminho que o entregue por descuido.
 */

export type MembroDaEquipe = {
  id: string;
  nome: string;
  email: string;
  papel: 'operador' | 'admin';
  /** Nulo é "está ativo". Com data, a pessoa não entra mais. */
  bloqueadoEm: Date | null;
  /**
   * Nulo é "nunca trocou a senha do provisionamento".
   *
   * É o estado que a tela precisa mostrar em destaque: uma senha de
   * provisionamento viva é uma senha que alguém mandou por mensagem e que
   * continua valendo.
   */
  senhaTrocadaEm: Date | null;
  /**
   * A última entrada no painel, de `audit_log`.
   *
   * Sai da trilha e não de `credenciais_de_operador.atualizada_em`: aquela
   * coluna também mexe ao provisionar e ao trocar senha, e "último acesso" que
   * conta troca de senha como acesso é um número que mente justamente na
   * pergunta que a tela faz — "esta pessoa ainda usa isto?".
   */
  ultimoAcesso: Date | null;
  /** Erradas desde o último acerto. */
  tentativas: number;
  /** Até quando a entrada está travada por erro de senha, se estiver. */
  travadaAte: Date | null;
  criadoEm: Date;
};

const PAPEIS_DA_EQUIPE = ['operador', 'admin'] as const;

/**
 * A equipe inteira, de quem opera a quem administra.
 *
 * Audita: é leitura de quem tem acesso a dado de todo cliente, e "quem viu a
 * lista de quem pode ver tudo" é exatamente o tipo de pergunta que a trilha
 * existe para responder.
 */
export async function equipe(banco: Banco, operador: Operador): Promise<MembroDaEquipe[]> {
  const pessoas = await comContexto(
    banco,
    { papel: operador.papel, userId: operador.id },
    async (tx) => {
      const linhas = await tx
        .select({
          id: users.id,
          nome: users.nome,
          email: users.email,
          papel: users.papel,
          bloqueadoEm: users.bloqueadoEm,
          criadoEm: users.criadoEm,
        })
        .from(users)
        .where(inArray(users.papel, PAPEIS_DA_EQUIPE))
        .orderBy(users.nome);

      // **O último acesso sai daqui, e não de uma transação de `sistema`.**
      // `marketize_sistema` tem `insert` em `audit_log` e **não** tem `select`
      // (migration 0001) — um caminho que não consegue auditar é pior que um
      // caminho barrado, mas *ler* a trilha é privilégio de operador. Lido
      // antes do registro abaixo, então esta leitura não conta a si mesma.
      const acessos = await ultimosAcessosEm(
        tx,
        linhas.map((l) => l.id),
      );

      await auditoriaEm(tx).registrar({
        ator: comoAtor(operador),
        acao: 'operador.leu_equipe',
        alvo: { tipo: 'plataforma', id: 'global' },
        metadata: { quantidade: linhas.length },
      });

      return { linhas, acessos };
    },
  );

  const { linhas: lista, acessos } = pessoas;
  if (lista.length === 0) return [];

  const credenciais = await credenciaisDe(
    banco,
    lista.map((p) => p.id),
  );

  return lista.flatMap((pessoa) => {
    // O `papel` vem do enum de `users`, que inclui `cliente`. O `where` já o
    // excluiu; este `flatMap` é o que prova isso ao `tsc` sem asserção.
    if (pessoa.papel === 'cliente') return [];
    const credencial = credenciais.get(pessoa.id);
    return [
      {
        id: pessoa.id,
        nome: pessoa.nome,
        email: pessoa.email,
        papel: pessoa.papel,
        bloqueadoEm: pessoa.bloqueadoEm,
        senhaTrocadaEm: credencial?.trocadaEm ?? null,
        ultimoAcesso: acessos.get(pessoa.id) ?? null,
        tentativas: credencial?.tentativas ?? 0,
        travadaAte: credencial?.bloqueadaAte ?? null,
        criadoEm: pessoa.criadoEm,
      },
    ];
  });
}

type DiagnosticoDaCredencial = {
  trocadaEm: Date | null;
  tentativas: number;
  bloqueadaAte: Date | null;
};

/**
 * O diagnóstico da credencial, **sem o hash**.
 *
 * Roda como `sistema` porque a tabela não tem grant para operador, e **não
 * audita**: é o enriquecimento da mesma lista que `equipe` já registrou. Uma
 * linha por pessoa aqui faria abrir `/usuarios` virar meia dúzia de registros
 * que não respondem nada além do que o primeiro respondeu.
 */
async function credenciaisDe(
  banco: Banco,
  ids: string[],
): Promise<Map<string, DiagnosticoDaCredencial>> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'diagnóstico de credencial da equipe' },
    async (tx) => {
      const linhas = await tx
        // **Quatro colunas nomeadas, e `senha_hash` não é uma delas.** O
        // `select` explícito é a primeira barreira; a montagem do `Map` logo
        // abaixo escolhe campo a campo e é a segunda. Acrescentar o hash em
        // **uma** das duas não vaza nada — o teste que prova isso é o que
        // tenta atravessar as duas.
        .select({
          userId: credenciaisDeOperador.userId,
          trocadaEm: credenciaisDeOperador.trocadaEm,
          tentativas: credenciaisDeOperador.tentativas,
          bloqueadaAte: credenciaisDeOperador.bloqueadaAte,
        })
        .from(credenciaisDeOperador)
        .where(inArray(credenciaisDeOperador.userId, ids));

      return new Map(
        linhas.map((l) => [
          l.userId,
          { trocadaEm: l.trocadaEm, tentativas: l.tentativas, bloqueadaAte: l.bloqueadaAte },
        ]),
      );
    },
  );
}

/**
 * A última `sessao.iniciada` de cada um, numa consulta só.
 *
 * Recebe a transação, e não a conexão: ela roda **dentro** da leitura que já é
 * de operador — o único papel com `select` em `audit_log`.
 */
async function ultimosAcessosEm(tx: BancoComContexto, ids: string[]): Promise<Map<string, Date>> {
  if (ids.length === 0) return new Map();

  const linhas = await tx
    .select({ atorId: auditLog.actorId, quando: sql<Date>`max(${auditLog.ocorridoEm})` })
    .from(auditLog)
    .where(and(eq(auditLog.action, 'sessao.iniciada'), inArray(auditLog.actorId, ids)))
    .groupBy(auditLog.actorId);

  return new Map(
    linhas.flatMap((l) => (l.atorId === null ? [] : [[l.atorId, new Date(l.quando)] as const])),
  );
}

// ---------------------------------------------------------------------------
// Escrita
// ---------------------------------------------------------------------------

export type ConviteRecusado =
  /** O e-mail já é de um cliente. Promover misturaria as superfícies (ADR-0002). */
  | { tipo: 'email_de_cliente' }
  /** Já existe alguém da equipe com este e-mail. */
  | { tipo: 'ja_existe' };

export type ConviteFeito = { tipo: 'convidado'; userId: string };

/**
 * Põe alguém novo na equipe.
 *
 * **Recebe o hash pronto, nunca a senha.** Quem gera e hasheia é a borda, com
 * `@marketize/auth` — este módulo não sabe hashear, pelo mesmo motivo de
 * `operadores.ts`: armazenamento não decide política de credencial. A senha em
 * claro não passa por aqui, logo não há como ela cair no `audit_log`.
 *
 * **Não reaproveita `provisionarOperador`.** Aquela função é o caminho do
 * script de linha de comando e audita como `sistema` — correto lá, onde não há
 * ninguém logado. Aqui há, e a trilha precisa dizer **qual admin** deu acesso a
 * quem. Era a diferença entre "o sistema criou um operador" e "o Marco criou um
 * operador", e numa tabela de quem pode ver todo cliente essa diferença é a
 * própria razão da trilha.
 *
 * Recusa em vez de sobrescrever: provisionar por cima trocaria a senha de
 * alguém que já usa o painel, e o pedido era "convidar", não "resetar".
 */
export async function convidarParaEquipe(
  banco: Banco,
  operador: Operador,
  {
    nome,
    email,
    papel,
    senhaHash,
    motivo,
  }: {
    nome: string;
    email: string;
    papel: 'operador' | 'admin';
    senhaHash: string;
    motivo: string;
  },
): Promise<ConviteFeito | ConviteRecusado> {
  exigirAdmin(operador, 'dar acesso ao painel');
  if (motivo.trim() === '') throw new Error('dar acesso ao painel exige motivo escrito');
  if (nome.trim() === '') throw new Error('o nome é obrigatório');

  return comContexto(banco, { papel: 'sistema', motivo: 'convidar para a equipe' }, async (tx) => {
    await exigirAdminAtivo(tx, operador);

    const [existente] = await tx
      .select({ id: users.id, papel: users.papel })
      .from(users)
      .where(sql`lower(${users.email}) = lower(${email})`)
      .limit(1);

    if (existente !== undefined) {
      return { tipo: existente.papel === 'cliente' ? 'email_de_cliente' : 'ja_existe' } as const;
    }

    const [novo] = await tx
      .insert(users)
      .values({ papel, nome: nome.trim(), email: email.trim() })
      .returning({ id: users.id });
    if (novo === undefined) throw new Error('não foi possível criar o acesso');

    await tx.insert(credenciaisDeOperador).values({ userId: novo.id, papel, senhaHash });

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: 'operador.provisionado',
      alvo: { tipo: 'user', id: novo.id },
      // E-mail e papel, nunca a senha nem o hash.
      metadata: { email: email.trim(), papel, motivo: motivo.trim() },
    });

    return { tipo: 'convidado', userId: novo.id } as const;
  });
}

export type BloqueioRecusado =
  /** Ninguém tira o próprio acesso — é como a equipe fica sem admin. */
  | { tipo: 'nao_pode_a_si' }
  /** Era o último admin ativo. Sem ele, ninguém mais provisiona nem desbloqueia. */
  | { tipo: 'ultimo_admin' }
  | { tipo: 'nao_encontrado' };

/**
 * Tira ou devolve o acesso de alguém da equipe.
 *
 * **Duas recusas que não são burocracia.** Bloquear a si mesmo e bloquear o
 * último admin ativo levam ao mesmo lugar: um painel em que ninguém consegue
 * mais desbloquear ninguém, e a saída passa a ser rodar o script de
 * provisionamento na Hostinger. O banco não tem como impedir isso sozinho —
 * é uma regra sobre o conjunto, não sobre a linha.
 *
 * O selo da sessão continua válido depois do bloqueio: ele prova **quem** é a
 * pessoa, não que ela ainda pode entrar. Quem barra é `sessaoBloqueada`, lida
 * no layout a cada requisição.
 */
export async function definirBloqueioDeMembro(
  banco: Banco,
  operador: Operador,
  { userId, bloqueado, motivo }: { userId: string; bloqueado: boolean; motivo: string },
): Promise<{ tipo: 'feito' } | BloqueioRecusado> {
  exigirAdmin(operador, bloqueado ? 'bloquear acesso ao painel' : 'devolver acesso ao painel');
  if (motivo.trim() === '') throw new Error('mexer no acesso exige motivo escrito');

  if (bloqueado && userId === operador.id) return { tipo: 'nao_pode_a_si' };

  return comContexto(banco, { papel: 'sistema', motivo: 'bloqueio de membro' }, async (tx) => {
    // **A trava vem antes da conferência de quem pede, e a ordem é o que fecha
    // a corrida.** Dois admins clicando em "tirar o acesso" um do outro ao
    // mesmo tempo liam, cada um, dois admins ativos, e os dois passavam — a
    // equipe terminava sem nenhum, com a saída sendo rodar o script de
    // provisionamento na Hostinger.
    //
    // `for update` sobre os admins ativos, **ordenado por id**, serializa os
    // dois: o segundo espera o primeiro terminar e relê o mundo já com a
    // mudança dele. A ordem fixa é o que impede os dois de travarem em
    // sentidos opostos e virarem deadlock.
    const admins = await travarAdminsAtivos(tx);

    // Só depois da trava: até aqui o papel e o bloqueio de quem pede podiam
    // mudar debaixo da leitura.
    await exigirAdminAtivo(tx, operador);

    const [alvo] = await tx
      .select({ id: users.id, papel: users.papel, email: users.email })
      .from(users)
      .where(and(eq(users.id, userId), inArray(users.papel, PAPEIS_DA_EQUIPE)))
      .limit(1);

    if (alvo === undefined) return { tipo: 'nao_encontrado' } as const;

    if (bloqueado && alvo.papel === 'admin' && admins.length <= 1) {
      return { tipo: 'ultimo_admin' } as const;
    }

    await tx
      .update(users)
      .set({ bloqueadoEm: bloqueado ? new Date() : null, atualizadoEm: sql`now()` })
      .where(eq(users.id, userId));

    // Devolver o acesso solta também a trava por erro de senha: quem voltou
    // com cinco tentativas gastas voltaria para uma porta fechada.
    if (!bloqueado) {
      await tx
        .update(credenciaisDeOperador)
        .set({ tentativas: 0, bloqueadaAte: null, atualizadaEm: sql`now()` })
        .where(eq(credenciaisDeOperador.userId, userId));
    }

    await auditoriaEm(tx).registrar({
      ator: comoAtor(operador),
      acao: bloqueado ? 'usuario.bloqueado' : 'usuario.desbloqueado',
      alvo: { tipo: 'user', id: userId },
      metadata: { email: alvo.email, papel: alvo.papel, motivo: motivo.trim() },
    });

    return { tipo: 'feito' } as const;
  });
}

/**
 * Quantos admins ativos existem.
 *
 * A tela usa para explicar a recusa **antes** de a pessoa tentar: com um admin
 * só, o botão de bloquear já aparece desabilitado e dizendo por quê, em vez de
 * aceitar o clique e devolver erro.
 */
export async function adminsAtivos(banco: Banco): Promise<number> {
  return comContexto(banco, { papel: 'sistema', motivo: 'contar admins' }, async (tx) => {
    const [linha] = await tx
      .select({ quantos: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.papel, 'admin'), isNull(users.bloqueadoEm)));
    return linha?.quantos ?? 0;
  });
}

/**
 * Trava os admins ativos para esta transação, em ordem fixa.
 *
 * Devolve quem são, porque quem chama precisa contá-los **depois** da trava —
 * contar antes é contar um mundo que a transação vizinha ainda vai mudar.
 *
 * **Nenhum teste desta suíte isola esta trava, e está escrito lá.** O caso que
 * ela resolve é dois admins bloqueando um ao outro ao mesmo tempo, cada um
 * atualizando a linha que o outro não travou; encenar isso pede controle sobre
 * o meio da transação, que `comContexto` não expõe. Não apague achando que é
 * enfeite por os testes continuarem verdes sem ela.
 */
async function travarAdminsAtivos(tx: BancoComContexto): Promise<Array<{ id: string }>> {
  return (
    tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.papel, 'admin'), isNull(users.bloqueadoEm)))
      // A ordem não é estética: dois `for update` pegando as mesmas linhas em
      // sentidos diferentes é a receita de deadlock.
      .orderBy(users.id)
      .for('update')
  );
}

/**
 * Confere, **no banco**, que quem está agindo ainda é admin e ainda tem acesso.
 *
 * `exigirAdmin` lê o papel do selo da sessão, e o selo foi emitido antes — ele
 * prova *quem* é a pessoa, não o que ela ainda pode. Entre o selo e agora ela
 * pode ter sido bloqueada ou rebaixada a operador, e nos dois casos
 * `exigirAdmin` continuaria deixando passar.
 *
 * Roda dentro da transação da escrita, então a conferência e o efeito são
 * atômicos: não há janela entre "conferi que ele é admin" e "escrevi".
 */
async function exigirAdminAtivo(tx: BancoComContexto, operador: Operador): Promise<void> {
  const [linha] = await tx
    .select({ papel: users.papel, bloqueadoEm: users.bloqueadoEm })
    .from(users)
    .where(eq(users.id, operador.id))
    .limit(1);

  // Quem sumiu do banco não age: falha fechado, como `usuarioBloqueado`.
  if (linha === undefined || linha.bloqueadoEm !== null) {
    throw new Error('quem pediu não tem mais acesso ao painel');
  }
  if (linha.papel !== 'admin') {
    throw new Error('quem pediu não é mais administrador');
  }
}

function comoAtor(operador: Operador): Ator {
  return { tipo: 'operador', id: operador.id, papel: operador.papel };
}
