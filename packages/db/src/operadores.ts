import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Banco } from './client';
import { comContexto } from './contexto';
import { auditoriaEm } from './audit/auditoria-em-postgres';
import { credenciaisDeOperador } from './schema/credenciais-de-operador';
import { users } from './schema/users';

/**
 * Operadores — T0.13.
 *
 * **Este módulo não sabe hashear senha, e isso é de propósito.** Ele recebe o
 * hash pronto e devolve o hash guardado; quem compara é `@marketize/auth`. Se
 * o algoritmo mudar, muda lá — e aqui nada muda, porque a coluna é texto e o
 * custo vai gravado dentro dele. A direção da dependência também fica certa:
 * armazenamento não decide política de credencial.
 */

export type PapelDeOperador = 'operador' | 'admin';

/**
 * Dez, e não cinco.
 *
 * O ADR-0015 usa cinco para o código de seis dígitos, onde há 20 bits e a
 * contagem é a única defesa. Senha escolhida por gente tem mais entropia que
 * isso, e operador digita errado — travar no quinto erro transforma dedo
 * gordo em chamado de suporte. O que o limite precisa impedir é varredura
 * automática, e dez em quinze minutos já impede.
 */
export const MAXIMO_DE_TENTATIVAS = 10;
export const BLOQUEIO_EM_MINUTOS = 15;

export type CredencialParaLogin = {
  userId: string;
  papel: PapelDeOperador;
  senhaHash: string;
  tentativas: number;
  bloqueadaAte: Date | null;
  /** Nulo é "nunca trocou desde o provisionamento". A tela exige a troca. */
  trocadaEm: Date | null;
};

/**
 * Busca a credencial pelo e-mail.
 *
 * `undefined` tanto para e-mail que não existe quanto para usuário bloqueado
 * ou sem credencial. Quem chama **não** deve distinguir os casos na resposta:
 * status diferente por e-mail existente é enumeração de operadores, que é a
 * mesma falha que a tela de entrada do cliente já evita.
 */
export async function buscarCredencialParaLogin(
  banco: Banco,
  email: string,
): Promise<CredencialParaLogin | undefined> {
  return comContexto(banco, { papel: 'sistema', motivo: 'login de operador' }, async (tx) => {
    const [linha] = await tx
      .select({
        userId: credenciaisDeOperador.userId,
        papel: credenciaisDeOperador.papel,
        senhaHash: credenciaisDeOperador.senhaHash,
        tentativas: credenciaisDeOperador.tentativas,
        bloqueadaAte: credenciaisDeOperador.bloqueadaAte,
        trocadaEm: credenciaisDeOperador.trocadaEm,
      })
      .from(credenciaisDeOperador)
      .innerJoin(users, eq(users.id, credenciaisDeOperador.userId))
      .where(and(sql`lower(${users.email}) = lower(${email})`, isNull(users.bloqueadoEm)))
      .limit(1);

    if (linha === undefined) return undefined;
    // `papel` da credencial nunca é 'cliente' — a 0004 garante pelo check.
    return { ...linha, papel: linha.papel as PapelDeOperador };
  });
}

/**
 * Conta o erro e diz se travou.
 *
 * `update … returning` numa ida só: duas requisições paralelas com a mesma
 * senha errada produzem dois incrementos, não um. Contar em memória aqui
 * seria não contar — em Workers cada instância tem a sua (ADR-0015 §3).
 */
export async function registrarErroDeSenha(
  banco: Banco,
  userId: string,
): Promise<{ tentativas: number; bloqueadaAte: Date | null }> {
  return comContexto(banco, { papel: 'sistema', motivo: 'erro de senha' }, async (tx) => {
    const [linha] = await tx
      .update(credenciaisDeOperador)
      .set({
        tentativas: sql`${credenciaisDeOperador.tentativas} + 1`,
        bloqueadaAte: sql`
          case when ${credenciaisDeOperador.tentativas} + 1 >= ${MAXIMO_DE_TENTATIVAS}
            then now() + ${`${BLOQUEIO_EM_MINUTOS} minutes`}::interval
            else ${credenciaisDeOperador.bloqueadaAte}
          end`,
        atualizadaEm: sql`now()`,
      })
      .where(eq(credenciaisDeOperador.userId, userId))
      .returning({
        tentativas: credenciaisDeOperador.tentativas,
        bloqueadaAte: credenciaisDeOperador.bloqueadaAte,
      });

    return linha ?? { tentativas: 0, bloqueadaAte: null };
  });
}

/** Zera o contador e registra a sessão na auditoria, na mesma transação. */
export async function registrarAcertoDeSenha(
  banco: Banco,
  { userId, papel }: { userId: string; papel: PapelDeOperador },
): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'acerto de senha' }, async (tx) => {
    await tx
      .update(credenciaisDeOperador)
      .set({ tentativas: 0, bloqueadaAte: null, atualizadaEm: sql`now()` })
      .where(eq(credenciaisDeOperador.userId, userId));

    await auditoriaEm(tx).registrar({
      ator: { tipo: 'operador', id: userId, papel },
      acao: 'sessao.iniciada',
      alvo: { tipo: 'sessao', id: userId },
    });
  });
}

/** Registra a recusa. Sem `userId` quando o e-mail não existe — não há a quem atribuir. */
export async function registrarRecusaDeLogin(
  banco: Banco,
  { userId, motivo }: { userId?: string | undefined; motivo: string },
): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'recusa de login' }, async (tx) => {
    await auditoriaEm(tx).registrar({
      ator:
        userId === undefined
          ? { tipo: 'sistema', origem: 'login-do-gestor' }
          : { tipo: 'operador', id: userId, papel: 'operador' },
      acao: 'sessao.recusada',
      alvo: { tipo: 'sessao', id: userId ?? 'desconhecido' },
      metadata: { motivo },
    });
  });
}

/**
 * Provisiona ou atualiza um operador — idempotente.
 *
 * Operador **não se cadastra sozinho**: a tela de entrada do gestor não tem
 * link para criar conta, de propósito (RF-02). Este é o único caminho, e
 * rodá-lo de novo troca a senha em vez de duplicar o usuário — porque a
 * alternativa, falhar com "e-mail já existe", faz quem está recuperando um
 * acesso perdido ir mexer no banco à mão.
 *
 * Recebe `senhaHash`, nunca a senha.
 */
export async function provisionarOperador(
  banco: Banco,
  {
    email,
    nome,
    papel,
    senhaHash,
  }: { email: string; nome: string; papel: PapelDeOperador; senhaHash: string },
): Promise<{ userId: string; criado: boolean }> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'provisionamento de operador' },
    async (tx) => {
      const [existente] = await tx
        .select({ id: users.id, papel: users.papel })
        .from(users)
        .where(sql`lower(${users.email}) = lower(${email})`)
        .limit(1);

      if (existente !== undefined && existente.papel === 'cliente') {
        throw new Error(
          `${email} já existe como cliente. Promover cliente a operador misturaria as duas ` +
            `superfícies, que o ADR-0002 separa — use outro e-mail.`,
        );
      }

      let userId = existente?.id;
      const criado = userId === undefined;

      if (userId === undefined) {
        const [novo] = await tx
          .insert(users)
          .values({ papel, nome, email })
          .returning({ id: users.id });
        if (novo === undefined) throw new Error(`não foi possível criar o operador ${email}`);
        userId = novo.id;
      } else {
        await tx
          .update(users)
          .set({ papel, nome, atualizadoEm: sql`now()` })
          .where(eq(users.id, userId));
      }

      await tx
        .insert(credenciaisDeOperador)
        .values({ userId, papel, senhaHash })
        .onConflictDoUpdate({
          target: credenciaisDeOperador.userId,
          set: {
            papel,
            senhaHash,
            // Volta a nulo: senha que veio do provisionamento não é segredo de
            // quem usa, e a tela exige a troca enquanto isto for nulo.
            trocadaEm: null,
            tentativas: 0,
            bloqueadaAte: null,
            atualizadaEm: sql`now()`,
          },
        });

      await auditoriaEm(tx).registrar({
        ator: { tipo: 'sistema', origem: 'provisionar-operador' },
        acao: 'operador.provisionado',
        alvo: { tipo: 'user', id: userId },
        metadata: { email, papel, criado },
      });

      return { userId, criado };
    },
  );
}

/** Troca a senha do próprio operador. Marca `trocada_em`, que é o que libera a tela. */
export async function trocarSenhaDeOperador(
  banco: Banco,
  { userId, senhaHash }: { userId: string; senhaHash: string },
): Promise<void> {
  await comContexto(banco, { papel: 'sistema', motivo: 'troca de senha' }, async (tx) => {
    await tx
      .update(credenciaisDeOperador)
      .set({
        senhaHash,
        trocadaEm: sql`now()`,
        tentativas: 0,
        bloqueadaAte: null,
        atualizadaEm: sql`now()`,
      })
      .where(eq(credenciaisDeOperador.userId, userId));

    await auditoriaEm(tx).registrar({
      ator: { tipo: 'operador', id: userId, papel: 'operador' },
      acao: 'operador.senha_trocada',
      alvo: { tipo: 'user', id: userId },
    });
  });
}

/**
 * O hash da senha atual de um operador, para conferir antes de trocar.
 *
 * A troca exige a senha atual: sem isso, quem encontrasse uma sessão aberta
 * no computador de outra pessoa trocaria a senha e ficaria com a conta. A
 * sessão prova que alguém entrou; a senha atual prova que é quem entrou.
 */
export async function senhaHashDoOperador(
  banco: Banco,
  userId: string,
): Promise<string | undefined> {
  return comContexto(
    banco,
    { papel: 'sistema', motivo: 'conferir a senha atual na troca' },
    async (tx) => {
      const [linha] = await tx
        .select({ senhaHash: credenciaisDeOperador.senhaHash })
        .from(credenciaisDeOperador)
        .where(eq(credenciaisDeOperador.userId, userId))
        .limit(1);
      return linha?.senhaHash;
    },
  );
}
