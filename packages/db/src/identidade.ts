import { eq, sql } from 'drizzle-orm';
import type { Banco } from './client';
import { comContexto, type BancoComContexto } from './contexto';
import { accounts, contatos, users, usuariosContas } from './schema/index';

/**
 * Quem é o número que falou, e o que ele pode fazer.
 *
 * É a **camada 1** do ADR-0014 §6: a conta vem do número, nunca da conversa.
 * Tudo aqui roda como `sistema`, porque o webhook chega sem sessão — e essa é
 * a única janela de papel amplo do produto, então ela não faz nada além de
 * resolver identidade.
 */

/** As três situações possíveis, e elas viram o estado do agente. */
export type QuemFalou =
  /** O número nunca falou com a gente. */
  | { situacao: 'desconhecido' }
  /** Falou, não se cadastrou. Conversa, mas não age (RF-59). */
  | { situacao: 'contato'; contatoId: string; nomeDoPerfil: string | null }
  /** Cadastrado, com seus negócios. */
  | {
      situacao: 'cliente';
      contatoId: string;
      userId: string;
      nome: string;
      bloqueado: boolean;
      contas: string[];
    };

export async function quemE(banco: Banco, telefone: string): Promise<QuemFalou> {
  return comContexto(banco, { papel: 'sistema', motivo: 'resolver número' }, async (tx) => {
    const [contato] = await tx
      .select()
      .from(contatos)
      .where(eq(contatos.telefone, telefone))
      .limit(1);

    if (contato === undefined) return { situacao: 'desconhecido' };

    if (contato.userId === null) {
      return {
        situacao: 'contato',
        contatoId: contato.id,
        nomeDoPerfil: contato.nomeDoPerfil,
      };
    }

    const [usuario] = await tx.select().from(users).where(eq(users.id, contato.userId)).limit(1);

    // Contato apontando para usuário que não existe mais: o `on delete set
    // null` impede, mas tratar o caso evita que uma inconsistência vire
    // exceção na frente do cliente.
    if (usuario === undefined) {
      return { situacao: 'contato', contatoId: contato.id, nomeDoPerfil: contato.nomeDoPerfil };
    }

    const vinculos = await tx
      .select({ accountId: usuariosContas.accountId })
      .from(usuariosContas)
      .where(eq(usuariosContas.userId, usuario.id));

    return {
      situacao: 'cliente',
      contatoId: contato.id,
      userId: usuario.id,
      nome: usuario.nome,
      bloqueado: usuario.bloqueadoEm !== null,
      contas: vinculos.map((v) => v.accountId),
    };
  });
}

/**
 * Registra o número que acabou de falar pela primeira vez.
 *
 * Idempotente por telefone: a Meta reentrega quando não recebe 200 a tempo, e
 * a primeira mensagem é justamente a que cria o contato. Em vez de falhar na
 * segunda, atualiza o nome do perfil e o último contato — que é o que a
 * reentrega de fato significa.
 */
export async function registrarContato(
  banco: Banco,
  { telefone, nomeDoPerfil }: { telefone: string; nomeDoPerfil?: string | undefined },
): Promise<string> {
  return comContexto(banco, { papel: 'sistema', motivo: 'primeiro contato' }, async (tx) => {
    const [contato] = await tx
      .insert(contatos)
      .values({ telefone, ...(nomeDoPerfil !== undefined ? { nomeDoPerfil } : {}) })
      .onConflictDoUpdate({
        target: contatos.telefone,
        set: {
          ultimoContatoEm: sql`now()`,
          // `coalesce` para não apagar um nome que já tínhamos quando a
          // entrega vier sem `contacts` — o que acontece em reentrega.
          nomeDoPerfil: sql`coalesce(excluded.nome_do_perfil, ${contatos.nomeDoPerfil})`,
        },
      })
      .returning({ id: contatos.id });

    if (contato === undefined) throw new Error(`contato de ${telefone} não foi registrado`);
    return contato.id;
  });
}

/** Marca que este número falou de novo. Alimenta a régua de reativação. */
export async function marcarContatoAtivo(banco: Banco, contatoId: string): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'atividade do contato' }, async (tx) => {
    await tx
      .update(contatos)
      .set({ ultimoContatoEm: sql`now()` })
      .where(eq(contatos.id, contatoId));
  });
}

export type DadosDoCadastro = {
  contatoId: string;
  nome: string;
  email: string;
  /** CPF ou CNPJ, só dígitos. */
  cpfCnpj: string;
  nomeDaEmpresa: string;
};

export type CadastroConcluido = { userId: string; accountId: string };

/**
 * O cadastro — e ele é **uma transação só**.
 *
 * Quatro escritas que não podem existir pela metade: o usuário, o negócio, o
 * vínculo entre os dois, e o contato apontando para o usuário. Um usuário sem
 * conta, ou uma conta sem dono, é exatamente o estado que a separação entre
 * contato e usuário existe para abolir — então ele não pode voltar pela porta
 * de uma falha no meio do caminho.
 *
 * Recusa quando o contato já virou usuário. Dois envios do mesmo formulário
 * criariam dois negócios, e quem segura isso em primeiro lugar é a queima do
 * link; esta é a segunda tranca, no banco.
 */
export async function concluirCadastro(
  banco: Banco,
  dados: DadosDoCadastro,
): Promise<CadastroConcluido> {
  return comContexto(banco, { papel: 'sistema', motivo: 'concluir cadastro' }, async (tx) => {
    const [contato] = await tx
      .select()
      .from(contatos)
      .where(eq(contatos.id, dados.contatoId))
      .limit(1);

    if (contato === undefined) throw new ContatoInexistente(dados.contatoId);
    if (contato.userId !== null) throw new CadastroJaFeito(dados.contatoId);

    return criarUsuarioEConta(tx, dados);
  });
}

/**
 * Usuário, conta, vínculo e a ligação com o contato — o miolo do cadastro,
 * dentro da transação de quem chama.
 *
 * Compartilhado pelas duas portas (o link do agente e o site) para que as
 * duas criem exatamente a mesma coisa: um `users` completo ou nenhum.
 */
export async function criarUsuarioEConta(
  tx: BancoComContexto,
  dados: DadosDoCadastro,
): Promise<CadastroConcluido> {
  const [usuario] = await tx
    .insert(users)
    .values({
      papel: 'cliente',
      nome: dados.nome,
      email: dados.email,
      cpfCnpj: dados.cpfCnpj,
    })
    .returning({ id: users.id });

  if (usuario === undefined) throw new Error('usuário não foi criado');

  const [conta] = await tx
    .insert(accounts)
    .values({ nome: dados.nomeDaEmpresa })
    .returning({ id: accounts.id });

  if (conta === undefined) throw new Error('conta não foi criada');

  await tx.insert(usuariosContas).values({ userId: usuario.id, accountId: conta.id });

  await tx.update(contatos).set({ userId: usuario.id }).where(eq(contatos.id, dados.contatoId));

  return { userId: usuario.id, accountId: conta.id };
}

export class ContatoInexistente extends Error {
  override readonly name = 'ContatoInexistente';
  constructor(contatoId: string) {
    super(`contato ${contatoId} não existe`);
  }
}

export class CadastroJaFeito extends Error {
  override readonly name = 'CadastroJaFeito';
  constructor(contatoId: string) {
    super(`contato ${contatoId} já tem cadastro`);
  }
}

/**
 * Acha o contato de um telefone sem criar nada.
 *
 * Existe para a tela de entrada: ela precisa saber se há para quem mandar o
 * link, e **não pode** criar contato a partir de um número digitado no site —
 * isso deixaria qualquer pessoa encher a nossa base com números alheios.
 */
export async function contatoDoTelefone(
  banco: Banco,
  telefone: string,
): Promise<{ contatoId: string; cadastrado: boolean } | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'achar contato' }, async (tx) => {
    const [contato] = await tx
      .select({ id: contatos.id, userId: contatos.userId })
      .from(contatos)
      .where(eq(contatos.telefone, telefone))
      .limit(1);

    if (contato === undefined) return undefined;
    return { contatoId: contato.id, cadastrado: contato.userId !== null };
  });
}

/**
 * O usuário e a conta de um contato, para a entrada pelo portal.
 *
 * Devolve **uma** conta — a primeira — porque a sessão age em uma por vez. Um
 * usuário com dois negócios entra no primeiro e troca depois; qual é "o
 * primeiro" vira pergunta de produto no dia em que alguém tiver dois, e até lá
 * decidir por ordem de criação é mais honesto que inventar uma preferência que
 * ninguém declarou.
 *
 * `undefined` quando o contato ainda não virou usuário: não há conta em que
 * agir, e uma sessão com `account_id` inexistente faria a RLS devolver vazio
 * sem dizer por quê.
 */
export async function quemEDoContato(
  banco: Banco,
  contatoId: string,
): Promise<{ userId: string; accountId: string } | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'entrada pelo portal' }, async (tx) => {
    const [contato] = await tx
      .select({ userId: contatos.userId })
      .from(contatos)
      .where(eq(contatos.id, contatoId))
      .limit(1);

    if (contato === undefined || contato.userId === null) return undefined;

    const [vinculo] = await tx
      .select({ accountId: usuariosContas.accountId })
      .from(usuariosContas)
      .where(eq(usuariosContas.userId, contato.userId))
      .orderBy(usuariosContas.criadoEm)
      .limit(1);

    if (vinculo === undefined) return undefined;

    return { userId: contato.userId, accountId: vinculo.accountId };
  });
}

/**
 * A conta deste usuário está bloqueada?
 *
 * Existe separada de `quemE` porque a pergunta é outra: aquela resolve **um
 * número** na entrada do webhook; esta resolve **uma sessão já aberta**, a
 * cada navegação no portal. Quem entrou ontem e foi bloqueado hoje continua
 * com o selo válido no cookie — o selo prova quem a pessoa é, não que ela
 * ainda pode entrar.
 *
 * Papel `sistema` e não `cliente`: a resposta decide se o contexto de cliente
 * chega a ser aberto, então ela precisa vir antes dele.
 */
export async function usuarioBloqueado(banco: Banco, userId: string): Promise<boolean> {
  return comContexto(banco, { papel: 'sistema', motivo: 'conferir bloqueio' }, async (tx) => {
    const [usuario] = await tx
      .select({ bloqueadoEm: users.bloqueadoEm })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    // Usuário que sumiu do banco não navega: falha fechado. É o caso de uma
    // conta apagada com o cookie ainda vivo no navegador de alguém.
    return usuario === undefined || usuario.bloqueadoEm !== null;
  });
}

/**
 * O telefone para onde vai o aviso de uma conta: pagamento confirmado,
 * lembrete do PIX.
 *
 * O caminho é conta → usuário vinculado → contato, porque o telefone mora no
 * contato (ADR-0014) e a cobrança só conhece a conta. Uma conta pode ter mais
 * de uma pessoa; o aviso vai para uma só, e qualquer uma delas pode agir
 * sobre ele. Escolher entre elas é decisão de produto que ainda não existe —
 * quando houver "responsável financeiro", é aqui que ela entra.
 */
export async function telefoneDaConta(
  banco: Banco,
  accountId: string,
): Promise<string | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'achar o telefone para avisar a conta' },
    async (tx) => {
      const [linha] = await tx
        .select({ telefone: contatos.telefone })
        .from(usuariosContas)
        .innerJoin(contatos, eq(contatos.userId, usuariosContas.userId))
        .where(eq(usuariosContas.accountId, accountId))
        .limit(1);

      return linha?.telefone;
    },
  );
}

/**
 * O telefone de um contato — quem respondeu SIM recebe o aviso do pagamento
 * e da campanha, e não o primeiro número da conta.
 */
export async function telefoneDoContato(
  banco: Banco,
  contatoId: string,
): Promise<string | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'achar o telefone de quem pediu a campanha' },
    async (tx) => {
      const [linha] = await tx
        .select({ telefone: contatos.telefone })
        .from(contatos)
        .where(eq(contatos.id, contatoId))
        .limit(1);
      return linha?.telefone;
    },
  );
}
