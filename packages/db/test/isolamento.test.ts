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
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import { accounts, users, auditLog, usuariosContas, linksMagicos } from '../src/schema/index';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE } from './recusa';
import { aplicarMigrations } from './aplicar-migrations';

let banco: BancoEfemero;
let conexao: Conexao;
let banco_: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const contaB = '22222222-2222-4222-8222-222222222222';
const usuarioA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const usuarioB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const operadora = 'ceceecec-ecec-4ece-8ece-ececececece1';
/** O dono de duas lojas do ADR-0014 §5. Vinculado a A **e** a B. */
const usuarioDeDois = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

beforeAll(async () => {
  banco = await subirPostgresEfemero();
  conexao = criarConexao(banco.url);
  banco_ = criarBanco(conexao);

  await aplicarMigrations(conexao);

  // Semeadura como dono da conexão, fora de qualquer papel de requisição:
  // os testes precisam de dado das duas contas para poder tentar cruzá-lo.
  await conexao`
    insert into accounts (id, nome) values
      (${contaA}, 'Restaurante Alfa'),
      (${contaB}, 'Clínica Beta')
  `;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj) values
      (${usuarioA},      'cliente',  'Dono Alfa',  'dono@alfa.com.br',         '11111111111'),
      (${usuarioB},      'cliente',  'Dono Beta',  'dono@beta.com.br',         '22222222222'),
      (${usuarioDeDois}, 'cliente',  'Dono Duas',  'dono@duas-lojas.com.br',   '33333333333'),
      (${operadora},     'operador', 'Operadora',  'operacao@semarketize.com', null)
  `;
  // O vínculo saiu de `users.account_id` e virou tabela (migration 0002). O
  // terceiro usuário pertence às duas contas — é ele que prova que a sessão,
  // e não o cadastro, decide o que se enxerga.
  await conexao`
    insert into usuarios_contas (user_id, account_id) values
      (${usuarioA},      ${contaA}),
      (${usuarioB},      ${contaB}),
      (${usuarioDeDois}, ${contaA}),
      (${usuarioDeDois}, ${contaB})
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

    // O dono de duas lojas aparece aqui **porque** tem vínculo com a conta A.
    // Quem não tem vínculo não aparece, e é isso que o teste prova: a lista
    // sai de `usuarios_contas`, não de uma coluna na linha do usuário.
    expect(linhas.map((linha) => linha.email).sort()).toEqual([
      'dono@alfa.com.br',
      'dono@duas-lojas.com.br',
    ]);
    expect(linhas.map((linha) => linha.email)).not.toContain('dono@beta.com.br');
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

/**
 * O caso que o ADR-0014 §5 cria e nomeia como o mais perigoso do produto: um
 * usuário com dois negócios. O risco é a campanha subir na conta errada, e o
 * que o banco precisa garantir é que **a sessão decide**, não o cadastro.
 */
describe('um usuário, dois negócios', () => {
  const naLojaA = { papel: 'cliente', accountId: contaA, userId: usuarioDeDois } as const;
  const naLojaB = { papel: 'cliente', accountId: contaB, userId: usuarioDeDois } as const;

  it('agindo na loja A, enxerga só a loja A — mesmo pertencendo às duas', async () => {
    const linhas = await comContexto(banco_, naLojaA, (db) => db.select().from(accounts));

    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.id).toBe(contaA);
  });

  it('o mesmo usuário, agindo na loja B, enxerga só a loja B', async () => {
    const linhas = await comContexto(banco_, naLojaB, (db) => db.select().from(accounts));

    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.id).toBe(contaB);
  });

  it('não enxerga o próprio vínculo com a outra conta', async () => {
    const linhas = await comContexto(banco_, naLojaA, (db) => db.select().from(usuariosContas));

    // Saber que existe outra conta é informação da sessão, não do banco.
    expect(linhas).toHaveLength(2);
    expect(linhas.every((l) => l.accountId === contaA)).toBe(true);
  });
});

describe('o vínculo é o que dá acesso', () => {
  it('usuário sem linha em usuarios_contas não aparece para quem está na conta', async () => {
    const solto = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    await conexao`
      insert into users (id, papel, nome, email, cpf_cnpj)
      values (${solto}, 'cliente', 'Solto', 'solto@lugar-nenhum.com.br', '99999999999')
      on conflict (id) do nothing
    `;

    const linhas = await comContexto(banco_, comoClienteA, (db) => db.select().from(users));

    expect(linhas.map((l) => l.id)).not.toContain(solto);
  });
});

/**
 * Link mágico é credencial: quem lê, entra como a outra pessoa. Nem o cliente
 * nem o operador recebem grant — e operador tem acesso transversal a tudo o
 * mais, então este é o caso em que a exceção precisa ser provada.
 */
describe('links mágicos não são legíveis por ninguém além do sistema', () => {
  it('o cliente não lê', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco_, comoClienteA, (db) => db.select().from(linksMagicos)),
    );

    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('o operador também não lê', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco_, comoOperadora, (db) => db.select().from(linksMagicos)),
    );

    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});
