/**
 * T0.13 e T0.14 — a credencial do operador e a fronteira entre superfícies.
 *
 * O teste que mais importa aqui não é o do login que dá certo: é o que prova
 * que **nenhum papel de cliente alcança a tabela de credenciais**, e que
 * cliente não consegue ter uma. Login que funciona a gente descobre na
 * primeira vez que usa; fronteira que erodiu, só quando já vazou.
 */
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { hashDeSenha, senhaConfere } from '@marketize/auth';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import {
  MAXIMO_DE_TENTATIVAS,
  buscarCredencialParaLogin,
  provisionarOperador,
  registrarAcertoDeSenha,
  registrarErroDeSenha,
  trocarSenhaDeOperador,
} from '../src/operadores';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE, VIOLACAO_DE_CHECK } from './recusa';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const SENHA = '@SenhaDeTeste1';
const RAPIDO = { iteracoes: 1000 };

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from credenciais_de_operador`;
  await conexao`delete from audit_log`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from users`;
  await conexao`delete from accounts`;
});

async function provisionar(
  email = 'operador@semarketize.com',
  papel: 'operador' | 'admin' = 'admin',
) {
  return provisionarOperador(banco, {
    email,
    nome: 'Operador de Teste',
    papel,
    senhaHash: await hashDeSenha(SENHA, RAPIDO),
  });
}

describe('provisionamento', () => {
  it('cria o usuário e a credencial juntos', async () => {
    const { userId, criado } = await provisionar();
    expect(criado).toBe(true);

    const credencial = await buscarCredencialParaLogin(banco, 'operador@semarketize.com');
    expect(credencial?.userId).toBe(userId);
    expect(credencial?.papel).toBe('admin');
  });

  it('nunca guarda a senha, só o hash', async () => {
    await provisionar();
    const [linha] = await conexao<{ senha_hash: string }[]>`
      select senha_hash from credenciais_de_operador
    `;
    expect(linha?.senha_hash).not.toBe(SENHA);
    expect(linha?.senha_hash).toContain('pbkdf2$');
  });

  it('rodar de novo troca a senha em vez de duplicar o usuário', async () => {
    const primeiro = await provisionar();

    const segundo = await provisionarOperador(banco, {
      email: 'operador@semarketize.com',
      nome: 'Operador de Teste',
      papel: 'admin',
      senhaHash: await hashDeSenha('@OutraSenha2', RAPIDO),
    });

    expect(segundo.userId).toBe(primeiro.userId);
    expect(segundo.criado).toBe(false);

    const credencial = await buscarCredencialParaLogin(banco, 'operador@semarketize.com');
    expect(await senhaConfere('@OutraSenha2', credencial!.senhaHash)).toBe(true);
    // A anterior deixa de valer na hora — é o caso de recuperar acesso perdido.
    expect(await senhaConfere(SENHA, credencial!.senhaHash)).toBe(false);
  });

  it('a senha do provisionamento nasce marcada como não trocada', async () => {
    await provisionar();
    const credencial = await buscarCredencialParaLogin(banco, 'operador@semarketize.com');
    expect(credencial?.trocadaEm).toBeNull();
  });

  it('trocar a senha marca a data e a anterior para de valer', async () => {
    const { userId } = await provisionar();
    await trocarSenhaDeOperador(banco, {
      userId,
      senhaHash: await hashDeSenha('@Trocada3', RAPIDO),
    });

    const credencial = await buscarCredencialParaLogin(banco, 'operador@semarketize.com');
    expect(credencial?.trocadaEm).toBeInstanceOf(Date);
    expect(await senhaConfere('@Trocada3', credencial!.senhaHash)).toBe(true);
    expect(await senhaConfere(SENHA, credencial!.senhaHash)).toBe(false);
  });

  it('recusa promover um cliente a operador', async () => {
    const [conta] = await conexao<{ id: string }[]>`
      insert into accounts (nome) values ('Padaria Souza') returning id
    `;
    await conexao`
      insert into users (papel, nome, email, cpf_cnpj)
      values ('cliente', 'Marcos', 'marcos@padariasouza.com.br', '12345678901')
    `;
    expect(conta).toBeDefined();

    await expect(provisionar('marcos@padariasouza.com.br')).rejects.toThrow(
      /já existe como cliente/,
    );
  });

  it('acha o e-mail sem ligar para maiúsculas', async () => {
    await provisionar('Operador@Semarketize.com');
    const credencial = await buscarCredencialParaLogin(banco, 'operador@SEMARKETIZE.com');
    expect(credencial).toBeDefined();
  });
});

describe('a fronteira entre superfícies (T0.14)', () => {
  it('cliente não consegue ter credencial — recusa do motor, não da aplicação', async () => {
    await conexao`insert into accounts (nome) values ('Padaria Souza')`;
    const [cliente] = await conexao<{ id: string }[]>`
      insert into users (papel, nome, email, cpf_cnpj)
      values ('cliente', 'Marcos', 'marcos@padariasouza.com.br', '12345678901')
      returning id
    `;

    const erro = await recusaDoBanco(
      conexao`
        insert into credenciais_de_operador (user_id, papel, senha_hash)
        values (${cliente!.id}, 'cliente', 'pbkdf2$1$a$b')
      `,
    );
    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
  });

  it('o papel de cliente não alcança a tabela de credenciais', async () => {
    await provisionar();
    const erro = await recusaDoBanco(
      comContexto(
        banco,
        { papel: 'cliente', accountId: '00000000-0000-0000-0000-000000000000', userId: 'x' },
        async (tx) => tx.execute('select senha_hash from credenciais_de_operador'),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('o papel de operador também não — nem o próprio hash', async () => {
    // Operador tem acesso transversal a dado de cliente por política nomeada.
    // Se a credencial fosse legível por ele, um operador leria o hash do admin.
    const { userId } = await provisionar();
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'operador', userId }, async (tx) =>
        tx.execute('select senha_hash from credenciais_de_operador'),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('ninguém apaga credencial — ela morre com o usuário, pela cascata', async () => {
    const { userId } = await provisionar();
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'sistema', motivo: 'teste' }, async (tx) =>
        tx.execute('delete from credenciais_de_operador'),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);

    await conexao`delete from users where id = ${userId}`;
    const [restante] = await conexao<{ sobrou: number }[]>`
      select count(*)::int as sobrou from credenciais_de_operador
    `;
    expect(restante?.sobrou).toBe(0);
  });
});

describe('usuário bloqueado', () => {
  it('não aparece na busca de login, mesmo com a senha certa', async () => {
    const { userId } = await provisionar();
    await conexao`update users set bloqueado_em = now() where id = ${userId}`;

    expect(await buscarCredencialParaLogin(banco, 'operador@semarketize.com')).toBeUndefined();
  });
});

describe('contagem de tentativas', () => {
  it('cada erro soma um', async () => {
    const { userId } = await provisionar();

    expect((await registrarErroDeSenha(banco, userId)).tentativas).toBe(1);
    expect((await registrarErroDeSenha(banco, userId)).tentativas).toBe(2);
  });

  it(`no ${MAXIMO_DE_TENTATIVAS}º erro a credencial trava`, async () => {
    const { userId } = await provisionar();

    for (let i = 1; i < MAXIMO_DE_TENTATIVAS; i += 1) {
      const parcial = await registrarErroDeSenha(banco, userId);
      expect(parcial.bloqueadaAte).toBeNull();
    }

    const ultimo = await registrarErroDeSenha(banco, userId);
    expect(ultimo.tentativas).toBe(MAXIMO_DE_TENTATIVAS);
    expect(ultimo.bloqueadaAte).toBeInstanceOf(Date);
    expect(ultimo.bloqueadaAte!.getTime()).toBeGreaterThan(Date.now());
  });

  it('o acerto zera o contador e solta a trava', async () => {
    const { userId } = await provisionar();
    for (let i = 0; i < MAXIMO_DE_TENTATIVAS; i += 1) await registrarErroDeSenha(banco, userId);

    await registrarAcertoDeSenha(banco, { userId, papel: 'admin' });

    const credencial = await buscarCredencialParaLogin(banco, 'operador@semarketize.com');
    expect(credencial?.tentativas).toBe(0);
    expect(credencial?.bloqueadaAte).toBeNull();
  });

  it('a contagem é do banco: dois erros em paralelo somam dois, não um', async () => {
    const { userId } = await provisionar();

    await Promise.all([registrarErroDeSenha(banco, userId), registrarErroDeSenha(banco, userId)]);

    const credencial = await buscarCredencialParaLogin(banco, 'operador@semarketize.com');
    expect(credencial?.tentativas).toBe(2);
  });
});

describe('auditoria', () => {
  it('o provisionamento fica registrado', async () => {
    const { userId } = await provisionar();
    const [linha] = await conexao<{ action: string; target: string }[]>`
      select action, target from audit_log where action = 'operador.provisionado'
    `;
    expect(linha?.target).toBe(`user:${userId}`);
  });

  it('a sessão iniciada fica registrada', async () => {
    const { userId } = await provisionar();
    await registrarAcertoDeSenha(banco, { userId, papel: 'admin' });

    const [contagem] = await conexao<{ quantas: number }[]>`
      select count(*)::int as quantas from audit_log where action = 'sessao.iniciada'
    `;
    expect(contagem?.quantas).toBe(1);
  });
});
