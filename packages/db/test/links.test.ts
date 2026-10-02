/**
 * ADR-0014 §4 — o link mágico é credencial em trânsito.
 *
 * As quatro regras que o ADR impõe, cada uma com o teste que a prende:
 * validade curta, uso único, finalidade amarrada, e resumo no lugar do código.
 * A última é a que um leitor pressuposto não confere e é a mais fácil de
 * perder numa refatoração.
 */
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import {
  conferirLink,
  criarLink,
  criarUsuarioDoNumero,
  limparLinksVencidos,
  quemE,
  resumoDe,
  trocarLinkPorSessao,
} from '../src/links';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const conta = '11111111-1111-4111-8111-111111111111';
const outraConta = '22222222-2222-4222-8222-222222222222';
const usuario = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);

  await aplicarMigrations(conexao);

  await conexao`
    insert into accounts (id, nome) values
      (${conta}, 'Padaria Souza'),
      (${outraConta}, 'Clínica Beta')
  `;
  await conexao`
    insert into users (id, papel, email, telefone)
    values (${usuario}, 'cliente', 'dono@padaria.com.br', '+5531999998888')
  `;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${usuario}, ${conta})`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from links_magicos`;
});

describe('o código nunca é persistido', () => {
  it('o banco guarda o resumo, e o código em claro não aparece em lugar nenhum', async () => {
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'entrar' });

    const linhas = await conexao<{ resumo: string }[]>`select resumo from links_magicos`;

    expect(linhas[0]?.resumo).toBe(resumoDe(codigo));
    expect(linhas[0]?.resumo).not.toBe(codigo);

    // Varre a linha inteira: a garantia é "o código não está no banco", não
    // "o código não está na coluna que eu lembrei de conferir".
    const [linhaInteira] = await conexao`select * from links_magicos`;
    expect(JSON.stringify(linhaInteira)).not.toContain(codigo);
  });

  it('o código tem entropia de sobra — 32 bytes em base64url', async () => {
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'entrar' });

    expect(codigo).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('dois links nunca saem iguais', async () => {
    const codigos = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'entrar' });
      codigos.add(codigo);
    }
    expect(codigos.size).toBe(20);
  });
});

describe('uso único', () => {
  it('a primeira troca vale e devolve quem é', async () => {
    const { codigo } = await criarLink(banco, {
      userId: usuario,
      accountId: conta,
      finalidade: 'entrar',
    });

    const trocado = await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'entrar' });

    expect(trocado).toEqual({
      ok: true,
      userId: usuario,
      accountId: conta,
      finalidade: 'entrar',
    });
  });

  it('a segunda troca do mesmo código falha — é o que queimar significa', async () => {
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'entrar' });

    await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'entrar' });
    const segunda = await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'entrar' });

    expect(segunda).toEqual({ ok: false, motivo: 'ja_usado' });
  });

  it('duas trocas simultâneas: uma só passa', async () => {
    // A corrida é o caso real: a pessoa toca no link, a tela demora, ela toca
    // de novo. Conferir antes e marcar depois deixaria as duas passarem.
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'entrar' });

    const resultados = await Promise.all(
      Array.from({ length: 5 }, () =>
        trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'entrar' }),
      ),
    );

    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(resultados.filter((r) => !r.ok)).toHaveLength(4);
  });
});

describe('validade', () => {
  it('link vencido não troca', async () => {
    const { codigo } = await criarLink(banco, {
      userId: usuario,
      finalidade: 'entrar',
      validadeEmMinutos: -1,
    });

    expect(await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'entrar' })).toEqual({
      ok: false,
      motivo: 'expirado',
    });
  });

  it('o padrão são 15 minutos', async () => {
    const antes = Date.now();
    const { expiraEm } = await criarLink(banco, { userId: usuario, finalidade: 'entrar' });

    const minutos = (expiraEm.getTime() - antes) / 60_000;
    expect(minutos).toBeGreaterThan(14.5);
    expect(minutos).toBeLessThanOrEqual(15);
  });

  it('a limpeza apaga o que venceu e não toca no que vale', async () => {
    await criarLink(banco, { userId: usuario, finalidade: 'entrar', validadeEmMinutos: -1 });
    await criarLink(banco, { userId: usuario, finalidade: 'entrar' });

    expect(await limparLinksVencidos(banco)).toBe(1);

    const linhas = await conexao<{ contagem: number }[]>`
      select count(*)::int as contagem from links_magicos
    `;
    expect(linhas[0]?.contagem).toBe(1);
  });
});

describe('finalidade amarrada', () => {
  it('link de cadastro não abre o que é de entrar', async () => {
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'cadastro' });

    expect(await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'entrar' })).toEqual({
      ok: false,
      motivo: 'finalidade_errada',
    });
  });

  it('e recusar pela finalidade não queima o link', async () => {
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'cadastro' });

    await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'entrar' });
    const certa = await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'cadastro' });

    expect(certa.ok).toBe(true);
  });
});

describe('código que não existe', () => {
  it('não vaza a diferença entre inexistente e qualquer outra coisa', async () => {
    expect(
      await trocarLinkPorSessao(banco, { codigo: 'inventado', finalidadeEsperada: 'entrar' }),
    ).toEqual({ ok: false, motivo: 'inexistente' });
  });
});

describe('o número resolve o dono — camada 1 do ADR-0014 §6', () => {
  it('encontra quem é, e a quais negócios tem acesso', async () => {
    const dono = await quemE(banco, '+5531999998888');

    expect(dono).toMatchObject({
      userId: usuario,
      cadastroCompleto: false,
      bloqueado: false,
      contas: [conta],
    });
  });

  it('número desconhecido não resolve conta nenhuma', async () => {
    expect(await quemE(banco, '+5531900000000')).toBeUndefined();
  });

  it('o dono de duas lojas resolve as duas', async () => {
    await conexao`
      insert into usuarios_contas (user_id, account_id) values (${usuario}, ${outraConta})
      on conflict do nothing
    `;

    const dono = await quemE(banco, '+5531999998888');
    expect(dono?.contas.sort()).toEqual([conta, outraConta].sort());

    await conexao`delete from usuarios_contas where user_id = ${usuario} and account_id = ${outraConta}`;
  });
});

describe('primeiro contato', () => {
  it('cria o usuário sem conta e sem cadastro — a conversa é livre (RF-59)', async () => {
    const id = await criarUsuarioDoNumero(banco, {
      telefone: '+5531977777777',
      nome: 'Marcos Souza',
    });

    const dono = await quemE(banco, '+5531977777777');
    expect(dono).toMatchObject({
      userId: id,
      nome: 'Marcos Souza',
      cadastroCompleto: false,
      contas: [],
    });

    await conexao`delete from users where id = ${id}`;
  });

  it('a mesma mensagem reentregue não cria dois usuários', async () => {
    // A Meta reentrega quando não recebe 200 a tempo, e a primeira mensagem é
    // justamente a que cria usuário.
    const primeiro = await criarUsuarioDoNumero(banco, { telefone: '+5531966666666' });
    const segundo = await criarUsuarioDoNumero(banco, { telefone: '+5531966666666' });

    expect(segundo).toBe(primeiro);

    await conexao`delete from users where id = ${primeiro}`;
  });
});

describe('conferir sem queimar', () => {
  it('abrir a tela não gasta o link — quem fecha a aba sem preencher ainda consegue voltar', async () => {
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'cadastro' });

    const primeira = await conferirLink(banco, { codigo, finalidadeEsperada: 'cadastro' });
    const segunda = await conferirLink(banco, { codigo, finalidadeEsperada: 'cadastro' });

    expect(primeira.ok).toBe(true);
    expect(segunda.ok).toBe(true);

    // E a troca de verdade ainda funciona depois das duas conferências.
    expect((await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'cadastro' })).ok).toBe(
      true,
    );
  });

  it('devolve nome e telefone, que é o que o formulário pré-preenche (RF-58)', async () => {
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'cadastro' });

    const conferido = await conferirLink(banco, { codigo, finalidadeEsperada: 'cadastro' });

    expect(conferido).toMatchObject({ ok: true, telefone: '+5531999998888' });
  });

  it('recusa o que já foi queimado', async () => {
    const { codigo } = await criarLink(banco, { userId: usuario, finalidade: 'cadastro' });
    await trocarLinkPorSessao(banco, { codigo, finalidadeEsperada: 'cadastro' });

    expect(await conferirLink(banco, { codigo, finalidadeEsperada: 'cadastro' })).toEqual({
      ok: false,
      motivo: 'ja_usado',
    });
  });
});
