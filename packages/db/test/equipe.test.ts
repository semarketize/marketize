/**
 * A equipe do painel — `/usuarios`.
 *
 * O que estes testes protegem é o acesso ao acesso. Três coisas, em ordem de
 * dano: que o hash de senha não saia por caminho nenhum, que só `admin` mexa em
 * quem entra, e que não exista sequência de cliques que deixe a equipe sem
 * nenhum admin para desbloquear os outros.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import { adminsAtivos, convidarParaEquipe, definirBloqueioDeMembro, equipe } from '../src/equipe';
import type { Operador } from '../src/acesso-operador';
import { credenciaisDeOperador, users } from '../src/schema/index';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE } from './recusa';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const clienteA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const ana: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };
const marco: Operador = { id: '0fffffff-ffff-4fff-8fff-ffffffffffff', papel: 'admin' };
const segundaAdmin: Operador = { id: '0aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab', papel: 'admin' };

const comoClienteA = { papel: 'cliente', accountId: contaA, userId: clienteA } as const;

/** Um hash qualquer no formato que `@marketize/auth` grava. Nunca uma senha. */
const HASH = 'pbkdf2$600000$c2FsdGluaG8$aGFzaGluaG8';

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);
  await conexao`insert into accounts (id, nome) values (${contaA}, 'Padaria Souza')`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from credenciais_de_operador`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from users`;
  await conexao`delete from audit_log`;

  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj) values
      (${clienteA}, 'cliente',  'Marcos',  'marcos@padaria.com',     '12345678901'),
      (${ana.id},   'operador', 'Ana',     'ana@semarketize.com',    null),
      (${marco.id}, 'admin',    'Marco',   'marco@semarketize.com',  null)`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${clienteA}, ${contaA})`;
  await conexao`
    insert into credenciais_de_operador (user_id, papel, senha_hash, trocada_em) values
      (${ana.id},   'operador', ${HASH}, null),
      (${marco.id}, 'admin',    ${HASH}, now())`;
});

describe('a lista de quem tem acesso', () => {
  it('traz a equipe e deixa o cliente de fora', async () => {
    const lista = await equipe(banco, ana);
    expect(lista.map((m) => m.email)).toEqual(['ana@semarketize.com', 'marco@semarketize.com']);

    // **A trilha conta o mesmo que a tela mostra.** O `where` do `select` e o
    // `flatMap` que estreita o tipo filtram a mesma coisa; sem esta afirmação,
    // tirar o `where` passaria batido — a lista continuaria certa e a trilha
    // registraria uma leitura maior do que houve.
    const [registro] = await conexao`
      select metadata from audit_log where action = 'operador.leu_equipe'`;
    expect(registro?.['metadata']).toMatchObject({ quantidade: lista.length });
  });

  /**
   * O estado que a tela precisa mostrar em destaque: senha de provisionamento
   * ainda valendo é senha que alguém mandou por mensagem.
   */
  it('diz quem nunca trocou a senha do provisionamento', async () => {
    const porEmail = new Map((await equipe(banco, ana)).map((m) => [m.email, m]));
    expect(porEmail.get('ana@semarketize.com')?.senhaTrocadaEm).toBeNull();
    expect(porEmail.get('marco@semarketize.com')?.senhaTrocadaEm).toBeInstanceOf(Date);
  });

  /**
   * **O hash não sai.** `credenciais_de_operador` não tem grant para operador
   * nenhum (migration 0004), e a função roda como `sistema` para ler o
   * diagnóstico. Se algum dia alguém acrescentar o hash ao select, este teste é
   * o que cai.
   */
  it('não devolve nada que se pareça com a senha', async () => {
    const lista = await equipe(banco, ana);
    const serializado = JSON.stringify(lista);
    expect(serializado).not.toContain(HASH);
    expect(serializado).not.toContain('pbkdf2');
    expect(Object.keys(lista[0] ?? {})).not.toContain('senhaHash');
  });

  it('e o operador continua sem alcançar a tabela de credenciais', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'operador', userId: ana.id }, async (tx) =>
        tx.select().from(credenciaisDeOperador),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('o último acesso sai da trilha, e troca de senha não conta como acesso', async () => {
    await conexao`
      insert into audit_log (actor_id, actor_papel, action, target, ocorrido_em) values
        (${ana.id}, 'operador', 'sessao.iniciada',       ${'sessao:' + ana.id}, '2026-10-10T09:00:00Z'),
        (${ana.id}, 'operador', 'sessao.iniciada',       ${'sessao:' + ana.id}, '2026-10-14T18:00:00Z'),
        (${ana.id}, 'operador', 'operador.senha_trocada', ${'user:' + ana.id},  '2026-10-15T10:00:00Z')`;

    const dela = (await equipe(banco, ana)).find((m) => m.id === ana.id);
    expect(dela?.ultimoAcesso?.toISOString()).toBe('2026-10-14T18:00:00.000Z');
  });

  it('quem nunca entrou tem último acesso nulo', async () => {
    const dela = (await equipe(banco, ana)).find((m) => m.id === ana.id);
    expect(dela?.ultimoAcesso).toBeNull();
  });

  it('a leitura entra na trilha', async () => {
    await equipe(banco, ana);
    const [registro] = await conexao`
      select actor_id, target, metadata from audit_log where action = 'operador.leu_equipe'`;
    expect(registro?.['actor_id']).toBe(ana.id);
    expect(registro?.['target']).toBe('plataforma:global');
    expect(registro?.['metadata']).toMatchObject({ quantidade: 2 });
  });

  it('o enriquecimento não grava linha própria', async () => {
    await equipe(banco, ana);
    const [contagem] = await conexao`select count(*)::int as n from audit_log`;
    expect(contagem?.['n']).toBe(1);
  });
});

describe('convidar para a equipe', () => {
  const convite = {
    nome: 'Bruno',
    email: 'bruno@semarketize.com',
    papel: 'operador' as const,
    senhaHash: HASH,
    motivo: 'entrou para o time de operação hoje',
  };

  it('o operador comum não convida ninguém', async () => {
    await expect(convidarParaEquipe(banco, ana, convite)).rejects.toThrow(/administrador/);
  });

  it('o admin convida, e a trilha diz qual admin foi', async () => {
    const feito = await convidarParaEquipe(banco, marco, convite);
    expect(feito.tipo).toBe('convidado');

    const [registro] = await conexao`
      select actor_id, actor_papel, metadata from audit_log
      where action = 'operador.provisionado'`;
    // **O admin, não "sistema".** `provisionarOperador` audita como sistema
    // porque é o caminho do script; aqui há alguém logado, e numa tabela de
    // quem vê todo cliente essa diferença é a razão da trilha.
    expect(registro?.['actor_id']).toBe(marco.id);
    expect(registro?.['actor_papel']).toBe('admin');
    expect(registro?.['metadata']).toMatchObject({
      email: 'bruno@semarketize.com',
      papel: 'operador',
      motivo: 'entrou para o time de operação hoje',
    });
  });

  it('e a senha nunca chega à trilha', async () => {
    await convidarParaEquipe(banco, marco, convite);
    const linhas = await conexao`select metadata::text as m from audit_log`;
    for (const linha of linhas) {
      expect(linha['m']).not.toContain(HASH);
      expect(linha['m']).not.toContain('pbkdf2');
    }
  });

  it('exige motivo escrito', async () => {
    await expect(convidarParaEquipe(banco, marco, { ...convite, motivo: '   ' })).rejects.toThrow(
      /motivo/,
    );
  });

  /**
   * ADR-0002: as duas superfícies são separadas. Promover um cliente a
   * operador faria uma pessoa existir dos dois lados da fronteira.
   */
  it('recusa e-mail que já é de cliente, sem tocar na linha dele', async () => {
    const resultado = await convidarParaEquipe(banco, marco, {
      ...convite,
      email: 'marcos@padaria.com',
    });
    expect(resultado).toEqual({ tipo: 'email_de_cliente' });

    const [cliente] = await conexao`select papel from users where id = ${clienteA}`;
    expect(cliente?.['papel']).toBe('cliente');
  });

  /**
   * Recusa em vez de sobrescrever: provisionar por cima trocaria a senha de
   * quem já usa o painel, e o pedido era "convidar", não "resetar".
   */
  it('recusa quem já está na equipe, sem trocar a senha dele', async () => {
    const resultado = await convidarParaEquipe(banco, marco, {
      ...convite,
      email: 'ana@semarketize.com',
      senhaHash: 'pbkdf2$600000$b3V0cm8$b3V0cm8',
    });
    expect(resultado).toEqual({ tipo: 'ja_existe' });

    const [credencial] = await conexao`
      select senha_hash from credenciais_de_operador where user_id = ${ana.id}`;
    expect(credencial?.['senha_hash']).toBe(HASH);
  });

  it('quem foi convidado nasce com a senha por trocar', async () => {
    const feito = await convidarParaEquipe(banco, marco, convite);
    if (feito.tipo !== 'convidado') throw new Error('esperava convite aceito');

    const novo = (await equipe(banco, marco)).find((m) => m.id === feito.userId);
    expect(novo).toMatchObject({ nome: 'Bruno', papel: 'operador', senhaTrocadaEm: null });
  });
});

describe('tirar e devolver acesso', () => {
  const motivo = 'saiu da empresa hoje';

  it('o operador comum não bloqueia ninguém', async () => {
    await expect(
      definirBloqueioDeMembro(banco, ana, { userId: marco.id, bloqueado: true, motivo }),
    ).rejects.toThrow(/administrador/);
  });

  it('o admin bloqueia, e a trilha guarda o motivo', async () => {
    const r = await definirBloqueioDeMembro(banco, marco, {
      userId: ana.id,
      bloqueado: true,
      motivo,
    });
    expect(r).toEqual({ tipo: 'feito' });

    const dela = (await equipe(banco, marco)).find((m) => m.id === ana.id);
    expect(dela?.bloqueadoEm).toBeInstanceOf(Date);

    const [registro] = await conexao`
      select actor_id, target, metadata from audit_log where action = 'usuario.bloqueado'`;
    expect(registro?.['actor_id']).toBe(marco.id);
    expect(registro?.['target']).toBe(`user:${ana.id}`);
    expect(registro?.['metadata']).toMatchObject({ motivo });
  });

  /**
   * **Ninguém tira o próprio acesso.** É o caminho mais curto para um painel
   * em que não há mais quem desbloqueie — e a saída passa a ser rodar script na
   * Hostinger.
   */
  it('o admin não bloqueia a si mesmo', async () => {
    const r = await definirBloqueioDeMembro(banco, marco, {
      userId: marco.id,
      bloqueado: true,
      motivo,
    });
    expect(r).toEqual({ tipo: 'nao_pode_a_si' });

    const [linha] = await conexao`select bloqueado_em from users where id = ${marco.id}`;
    expect(linha?.['bloqueado_em']).toBeNull();
  });

  /** E o último admin ativo também não cai, nem pela mão de outro admin. */
  it('o último admin ativo não é bloqueado', async () => {
    await conexao`
      insert into users (id, papel, nome, email) values
        (${segundaAdmin.id}, 'admin', 'Clara', 'clara@semarketize.com')`;
    await conexao`
      insert into credenciais_de_operador (user_id, papel, senha_hash)
      values (${segundaAdmin.id}, 'admin', ${HASH})`;

    // Com dois admins, dá para bloquear um.
    expect(
      await definirBloqueioDeMembro(banco, segundaAdmin, {
        userId: marco.id,
        bloqueado: true,
        motivo,
      }),
    ).toEqual({ tipo: 'feito' });
    expect(await adminsAtivos(banco)).toBe(1);

    // Com um só, não dá — nem por outro admin, nem por ele mesmo.
    const r = await definirBloqueioDeMembro(banco, marco, {
      userId: segundaAdmin.id,
      bloqueado: true,
      motivo,
    });
    expect(r).toEqual({ tipo: 'ultimo_admin' });
    expect(await adminsAtivos(banco)).toBe(1);
  });

  it('bloquear operador comum não esbarra na regra do último admin', async () => {
    expect(
      await definirBloqueioDeMembro(banco, marco, { userId: ana.id, bloqueado: true, motivo }),
    ).toEqual({ tipo: 'feito' });
  });

  /**
   * Devolver o acesso solta também a trava por erro de senha: quem voltou com
   * as tentativas gastas voltaria para uma porta fechada.
   */
  it('devolver o acesso zera a trava de senha', async () => {
    await conexao`
      update credenciais_de_operador
      set tentativas = 10, bloqueada_ate = now() + interval '15 minutes'
      where user_id = ${ana.id}`;
    await definirBloqueioDeMembro(banco, marco, { userId: ana.id, bloqueado: true, motivo });

    await definirBloqueioDeMembro(banco, marco, {
      userId: ana.id,
      bloqueado: false,
      motivo: 'voltou da licença',
    });

    const dela = (await equipe(banco, marco)).find((m) => m.id === ana.id);
    expect(dela).toMatchObject({ bloqueadoEm: null, tentativas: 0, travadaAte: null });

    const [registro] = await conexao`
      select actor_id from audit_log where action = 'usuario.desbloqueado'`;
    expect(registro?.['actor_id']).toBe(marco.id);
  });

  it('exige motivo escrito nas duas direções', async () => {
    for (const bloqueado of [true, false]) {
      await expect(
        definirBloqueioDeMembro(banco, marco, { userId: ana.id, bloqueado, motivo: ' ' }),
      ).rejects.toThrow(/motivo/);
    }
  });

  it('id que não é da equipe não encontra nada', async () => {
    const r = await definirBloqueioDeMembro(banco, marco, {
      userId: clienteA,
      bloqueado: true,
      motivo,
    });
    expect(r).toEqual({ tipo: 'nao_encontrado' });
  });

  it('o cliente não lê a lista da equipe pelo banco', async () => {
    const lidas = await comContexto(banco, comoClienteA, async (tx) =>
      tx.select({ email: users.email }).from(users),
    );
    expect(lidas.map((l) => l.email)).toEqual(['marcos@padaria.com']);
  });
});
