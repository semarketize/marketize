/**
 * T0.9 — Isolamento entre contas.
 *
 * "Testes de RLS não são opcionais" (SPEC.md §7). Esta suíte é a que impede
 * o isolamento de erodir conforme o schema cresce: toda tabela nova com dado
 * de cliente ganha um caso aqui.
 *
 * Cada teste abaixo tenta ativamente atravessar a fronteira. Um teste que só
 * confirma o caminho feliz não prova isolamento nenhum.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client.js';
import { comContexto } from '../src/contexto.js';
import { accounts, users, auditLog } from '../src/schema/index.js';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero.js';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE, VIOLACAO_DE_CHECK } from './recusa.js';

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

let banco: BancoEfemero;
let conexao: Conexao;
let banco_: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const contaB = '22222222-2222-4222-8222-222222222222';
const usuarioA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const usuarioB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const operadora = 'ceceecec-ecec-4ece-8ece-ececececece1';

beforeAll(async () => {
  banco = await subirPostgresEfemero();
  conexao = criarConexao(banco.url);
  banco_ = criarBanco(conexao);

  await conexao.unsafe(readFileSync(join(MIGRATIONS, '0001_fundacao.sql'), 'utf8'));

  // Semeadura como dono da conexão, fora de qualquer papel de requisição:
  // os testes precisam de dado das duas contas para poder tentar cruzá-lo.
  await conexao`
    insert into accounts (id, nome) values
      (${contaA}, 'Restaurante Alfa'),
      (${contaB}, 'Clínica Beta')
  `;
  await conexao`
    insert into users (id, account_id, papel, email) values
      (${usuarioA}, ${contaA}, 'cliente',  'dono@alfa.com.br'),
      (${usuarioB}, ${contaB}, 'cliente',  'dono@beta.com.br'),
      (${operadora}, null,     'operador', 'operacao@semarketize.com')
  `;
}, 120_000);

afterAll(async () => {
  await conexao?.end();
  await banco?.encerrar();
});

const comoClienteA = { papel: 'cliente', accountId: contaA, userId: usuarioA } as const;
const comoClienteB = { papel: 'cliente', accountId: contaB, userId: usuarioB } as const;
const comoOperadora = { papel: 'operador', userId: operadora } as const;

describe('conta A não enxerga dado da conta B', () => {
  it('lê apenas a própria conta', async () => {
    const linhas = await comContexto(banco_, comoClienteA, (db) => db.select().from(accounts));

    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.id).toBe(contaA);
  });

  it('lê apenas os usuários da própria conta', async () => {
    const linhas = await comContexto(banco_, comoClienteA, (db) => db.select().from(users));

    expect(linhas.map((linha) => linha.email)).toEqual(['dono@alfa.com.br']);
  });

  it('não enxerga o operador, que não pertence a conta nenhuma', async () => {
    const linhas = await comContexto(banco_, comoClienteB, (db) => db.select().from(users));

    expect(linhas.map((linha) => linha.id)).not.toContain(operadora);
  });

  it('não altera a conta alheia — o update não atinge linha nenhuma', async () => {
    await comContexto(banco_, comoClienteA, async (db) => {
      await db.update(accounts).set({ nome: 'Sequestrada' });
    });

    const [beta] = await conexao`select nome from accounts where id = ${contaB}`;
    expect(beta?.['nome']).toBe('Clínica Beta');
  });
});

describe('o operador enxerga todas as contas, por política e não por bypass', () => {
  it('lê as duas contas', async () => {
    const linhas = await comContexto(banco_, comoOperadora, (db) => db.select().from(accounts));

    expect(linhas.map((linha) => linha.id).sort()).toEqual([contaA, contaB].sort());
  });

  it('não escreve em conta de cliente', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco_, comoOperadora, async (db) => {
        await db.update(accounts).set({ nome: 'Editada pelo operador' });
      }),
    );

    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('audit_log é append-only e não é legível pelo cliente', () => {
  it('cliente escreve mas não lê', async () => {
    await comContexto(banco_, comoClienteA, async (db) => {
      await db.insert(auditLog).values({
        accountId: contaA,
        actorId: usuarioA,
        actorPapel: 'cliente',
        action: 'teste.escrita',
        target: `account:${contaA}`,
      });
    });

    const erro = await recusaDoBanco(
      comContexto(banco_, comoClienteA, (db) => db.select().from(auditLog)),
    );

    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('nem o operador apaga registro', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco_, comoOperadora, async (db) => {
        await db.delete(auditLog);
      }),
    );

    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('a falha é fechada', () => {
  it('sem `set role`, o papel de conexão da aplicação não lê nada', async () => {
    // Reproduz o cenário que mais assusta: um caminho de código que abre
    // transação e esquece de aplicar o contexto. Com marketize_app noinherit,
    // isso é erro de permissão — não é leitura irrestrita.
    const erro = await recusaDoBanco(
      conexao.begin(async (tx) => {
        await tx.unsafe('set local role marketize_app');
        return tx`select id from accounts`;
      }),
    );

    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('cliente sem account_id nas claims não enxerga conta alguma', async () => {
    const linhas = await conexao.begin(async (tx) => {
      await tx.unsafe('set local role marketize_cliente');
      await tx`select set_config('request.jwt.claims', '{"papel":"cliente"}', true)`;
      return tx`select id from accounts`;
    });

    expect(linhas).toHaveLength(0);
  });
});

describe('restrições do schema', () => {
  it('operador com account_id é recusado pelo banco', async () => {
    const erro = await recusaDoBanco(
      conexao`
        insert into users (id, account_id, papel, email)
        values (gen_random_uuid(), ${contaA}, 'operador', 'infiltrado@semarketize.com')
      `,
    );

    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
    expect(erro.constraint_name).toBe('usuario_cliente_tem_conta');
  });

  it('cliente sem account_id é recusado pelo banco', async () => {
    const erro = await recusaDoBanco(
      conexao`
        insert into users (id, account_id, papel, email)
        values (gen_random_uuid(), null, 'cliente', 'orfao@alfa.com.br')
      `,
    );

    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
    expect(erro.constraint_name).toBe('usuario_cliente_tem_conta');
  });
});
