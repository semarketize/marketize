/**
 * ADR-0015 §3 — o código de seis números tem 20 bits, e seis guardas no lugar
 * da entropia. Cada guarda tem aqui o teste que a prende, porque cada uma é
 * fácil de perder numa refatoração sem que nada mais quebre.
 *
 * E o cadastro pelo site (migration 0006): o número é provado antes de a
 * conta nascer, e a conta nasce numa transação só.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import {
  cadastrarPeloSite,
  conferirCodigoDeCadastro,
  confirmarTelefoneDaVerificacao,
  entrarComCodigoDigitado,
  EmailJaCadastrado,
  NumeroJaCadastrado,
  PEDIDOS_POR_DIA,
  pedirCodigoDeCadastro,
  pedirCodigoDeEntrada,
  TENTATIVAS_POR_CODIGO,
  VerificacaoInvalida,
} from '../src/codigos';
import { trocarLinkPorSessao } from '../src/links';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const TELEFONE_CLIENTE = '+5531999998888';
const TELEFONE_SO_CONTATO = '+5531977776666';
const TELEFONE_DESCONHECIDO = '+5531955554444';

const usuario = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const conta = '11111111-1111-4111-8111-111111111111';
const contatoCliente = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const contatoSemCadastro = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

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
  await conexao`delete from links_magicos`;
  await conexao`delete from verificacoes_de_telefone`;
  await conexao`delete from contatos`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from users where papel = 'cliente'`;
  await conexao`delete from accounts`;

  await conexao`insert into accounts (id, nome) values (${conta}, 'Padaria Souza')`;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj)
    values (${usuario}, 'cliente', 'Marcos Souza', 'marcos@padaria.com', '12345678901')
  `;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${usuario}, ${conta})`;
  await conexao`
    insert into contatos (id, telefone, nome_do_perfil, user_id) values
      (${contatoCliente}, ${TELEFONE_CLIENTE}, 'Marcos', ${usuario}),
      (${contatoSemCadastro}, ${TELEFONE_SO_CONTATO}, 'Ana', null)
  `;
});

/** Um código que com certeza não é o certo. */
const errado = (certo: string) => (certo === '000000' ? '111111' : '000000');

describe('entrar com código', () => {
  it('quem tem conta recebe um código de seis números, e ele entra', async () => {
    const pedido = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);

    expect(pedido.codigo).toMatch(/^\d{6}$/);
    const resultado = await entrarComCodigoDigitado(banco, {
      pedidoId: pedido.pedidoId,
      codigo: pedido.codigo!,
    });
    expect(resultado).toEqual({ ok: true, contatoId: contatoCliente });
  });

  it('acha o contato por qualquer das grafias, e manda para a que está no contato', async () => {
    const pedido = await pedirCodigoDeEntrada(banco, '+553199998888');
    expect(pedido.codigo).toMatch(/^\d{6}$/);
    expect(pedido.para).toBe(TELEFONE_CLIENTE);
  });

  it('o código em claro não está em lugar nenhum da linha', async () => {
    const pedido = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);
    const [linha] = await conexao`select * from links_magicos`;
    expect(JSON.stringify(linha)).not.toContain(`"${pedido.codigo!}"`);
    expect(linha?.['resumo_do_codigo']).toMatch(/^[0-9a-f]{64}$/);
  });

  it('pedido fantasma: número sem conta recebe um pedido com a mesma forma, e nada é gravado', async () => {
    for (const telefone of [TELEFONE_SO_CONTATO, TELEFONE_DESCONHECIDO]) {
      const pedido = await pedirCodigoDeEntrada(banco, telefone);
      expect(pedido.pedidoId).toMatch(/^[0-9a-f-]{36}$/);
      expect(pedido.codigo).toBeUndefined();
    }
    const [contagem] = await conexao<{ total: number }[]>`
      select count(*)::int as total from links_magicos`;
    expect(contagem?.total).toBe(0);
    // E não cria contato a partir de número digitado no site.
    const contatos =
      await conexao`select 1 from contatos where telefone = ${TELEFONE_DESCONHECIDO}`;
    expect(contatos).toHaveLength(0);
  });

  it('o fantasma falha igual ao código errado, e nunca diz que esgotou', async () => {
    const fantasma = await pedirCodigoDeEntrada(banco, TELEFONE_DESCONHECIDO);
    for (let i = 0; i < TENTATIVAS_POR_CODIGO + 2; i++) {
      expect(
        await entrarComCodigoDigitado(banco, { pedidoId: fantasma.pedidoId, codigo: '123456' }),
      ).toEqual({ ok: false });
    }
  });

  it('cerco: o código certo de um pedido não entra pelo pedido de outro', async () => {
    const meu = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);
    const outroId = '99999999-9999-4999-8999-999999999999';
    expect(
      await entrarComCodigoDigitado(banco, { pedidoId: outroId, codigo: meu.codigo! }),
    ).toEqual({ ok: false });
  });

  it('pedido que não é uuid falha sem estourar', async () => {
    expect(
      await entrarComCodigoDigitado(banco, { pedidoId: "x' or 1=1 --", codigo: '123456' }),
    ).toEqual({ ok: false });
  });

  it('cinco tentativas: depois delas nem o código certo entra', async () => {
    const pedido = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);
    for (let i = 0; i < TENTATIVAS_POR_CODIGO; i++) {
      await entrarComCodigoDigitado(banco, {
        pedidoId: pedido.pedidoId,
        codigo: errado(pedido.codigo!),
      });
    }
    expect(
      await entrarComCodigoDigitado(banco, { pedidoId: pedido.pedidoId, codigo: pedido.codigo! }),
    ).toEqual({ ok: false });
  });

  it('as tentativas são contadas no banco: dez em paralelo não furam o limite', async () => {
    const pedido = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);
    await Promise.all(
      Array.from({ length: 10 }, () =>
        entrarComCodigoDigitado(banco, {
          pedidoId: pedido.pedidoId,
          codigo: errado(pedido.codigo!),
        }),
      ),
    );
    const [linha] = await conexao<{ tentativas: number }[]>`select tentativas from links_magicos`;
    expect(linha?.tentativas).toBe(TENTATIVAS_POR_CODIGO);
  });

  it('uso único: o mesmo código não entra duas vezes, nem em corrida', async () => {
    const pedido = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);
    const resultados = await Promise.all(
      [1, 2, 3].map(() =>
        entrarComCodigoDigitado(banco, { pedidoId: pedido.pedidoId, codigo: pedido.codigo! }),
      ),
    );
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
  });

  it('reenviar invalida o código anterior', async () => {
    const primeiro = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);
    const segundo = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);

    expect(
      await entrarComCodigoDigitado(banco, {
        pedidoId: primeiro.pedidoId,
        codigo: primeiro.codigo!,
      }),
    ).toEqual({ ok: false });
    expect(
      await entrarComCodigoDigitado(banco, { pedidoId: segundo.pedidoId, codigo: segundo.codigo! }),
    ).toEqual({ ok: true, contatoId: contatoCliente });
  });

  it('reenviar não queima o link que o agente mandou na conversa', async () => {
    const { criarLink } = await import('../src/links');
    const doAgente = await criarLink(banco, { contatoId: contatoCliente, finalidade: 'entrar' });
    await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);
    const trocado = await trocarLinkPorSessao(banco, {
      codigo: doAgente.codigo,
      finalidadeEsperada: 'entrar',
    });
    expect(trocado.ok).toBe(true);
  });

  it('código vencido não entra', async () => {
    const pedido = await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE);
    await conexao`update links_magicos set expira_em = now() - interval '1 second'`;
    expect(
      await entrarComCodigoDigitado(banco, { pedidoId: pedido.pedidoId, codigo: pedido.codigo! }),
    ).toEqual({ ok: false });
  });

  it('teto diário na entrada: com dez pedidos no dia, o próximo vira fantasma', async () => {
    for (let i = 0; i < PEDIDOS_POR_DIA; i++) {
      await conexao`
        insert into links_magicos (resumo, resumo_do_codigo, contato_id, finalidade, expira_em, criado_em)
        values (${`r${String(i)}`}, 'x', ${contatoCliente}, 'entrar', now(), now() - interval '2 hours')`;
    }
    expect((await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE)).codigo).toBeUndefined();
  });

  it('limite de pedidos no banco: o quarto em dez minutos vira fantasma', async () => {
    const pedidos = [];
    for (let i = 0; i < 4; i++) pedidos.push(await pedirCodigoDeEntrada(banco, TELEFONE_CLIENTE));
    expect(pedidos.slice(0, 3).every((p) => p.codigo !== undefined)).toBe(true);
    expect(pedidos[3]?.codigo).toBeUndefined();
  });
});

describe('cadastro pelo site', () => {
  const dados = {
    nome: 'Joana Lima',
    email: 'joana@floricultura.com',
    cpfCnpj: '98765432100',
    nomeDaEmpresa: 'Floricultura Lima',
  };

  async function verificar(telefone: string): Promise<string> {
    const pedido = await pedirCodigoDeCadastro(banco, telefone);
    if (pedido.limitado) throw new Error('limitado');
    const conferido = await conferirCodigoDeCadastro(banco, {
      verificacaoId: pedido.verificacaoId,
      codigo: pedido.codigo,
    });
    expect(conferido).toEqual({ ok: true, telefone });
    return pedido.verificacaoId;
  }

  it('número novo: contato, usuário e conta nascem juntos', async () => {
    const verificacaoId = await verificar(TELEFONE_DESCONHECIDO);
    const feito = await cadastrarPeloSite(banco, { verificacaoId, ...dados });

    expect(feito.userId).not.toBe(usuario);
    const [linha] = await conexao`
      select c.telefone, u.nome, u.email, u.cpf_cnpj, a.nome as empresa
      from contatos c
      join users u on u.id = c.user_id
      join usuarios_contas uc on uc.user_id = u.id
      join accounts a on a.id = uc.account_id
      where c.telefone = ${TELEFONE_DESCONHECIDO}`;
    expect(linha).toMatchObject({
      telefone: TELEFONE_DESCONHECIDO,
      nome: 'Joana Lima',
      email: 'joana@floricultura.com',
      cpf_cnpj: '98765432100',
      empresa: 'Floricultura Lima',
    });
  });

  it('o contato nasce com o número que a Meta reconheceu, não com o digitado', async () => {
    const pedido = await pedirCodigoDeCadastro(banco, '+5531933332222');
    if (pedido.limitado) throw new Error('limitado');
    await confirmarTelefoneDaVerificacao(banco, {
      verificacaoId: pedido.verificacaoId,
      telefone: '+553133332222',
    });
    await conferirCodigoDeCadastro(banco, {
      verificacaoId: pedido.verificacaoId,
      codigo: pedido.codigo,
    });
    await cadastrarPeloSite(banco, { verificacaoId: pedido.verificacaoId, ...dados });
    const linhas = await conexao`select 1 from contatos where telefone = '+553133332222'`;
    expect(linhas).toHaveLength(1);
  });

  it('quem já conversou com o agente vira usuário no mesmo contato', async () => {
    const verificacaoId = await verificar(TELEFONE_SO_CONTATO);
    await cadastrarPeloSite(banco, { verificacaoId, ...dados });
    const [contato] = await conexao`select user_id from contatos where id = ${contatoSemCadastro}`;
    expect(contato?.['user_id']).not.toBeNull();
  });

  it('quem já tem conta prova o número e não ganha sessão — a entrada é pelo /entrar', async () => {
    const verificacaoId = await verificar(TELEFONE_CLIENTE);
    await expect(cadastrarPeloSite(banco, { verificacaoId, ...dados })).rejects.toBeInstanceOf(
      NumeroJaCadastrado,
    );
    const [contagem] = await conexao<{ total: number }[]>`
      select count(*)::int as total from accounts`;
    expect(contagem?.total).toBe(1);
  });

  it('a conta existente é achada na outra grafia do celular', async () => {
    const verificacaoId = await verificar('+553199998888');
    await expect(cadastrarPeloSite(banco, { verificacaoId, ...dados })).rejects.toBeInstanceOf(
      NumeroJaCadastrado,
    );
  });

  it('regravar na grafia da Meta não fura o limite nem deixa códigos vivos', async () => {
    const vivos: string[] = [];
    for (let i = 0; i < 3; i++) {
      const pedido = await pedirCodigoDeCadastro(banco, '+5531966665555');
      if (pedido.limitado) throw new Error('limitado cedo demais');
      vivos.push(pedido.verificacaoId);
      await confirmarTelefoneDaVerificacao(banco, {
        verificacaoId: pedido.verificacaoId,
        telefone: '+553166665555',
      });
    }
    expect((await pedirCodigoDeCadastro(banco, '+5531966665555')).limitado).toBe(true);
    const [linhas] = await conexao<{ total: number }[]>`
      select count(*)::int as total from verificacoes_de_telefone where usada_em is null`;
    expect(linhas?.total).toBe(1);
  });

  it('teto diário: com dez pedidos nas últimas 24 horas, o próximo é recusado', async () => {
    for (let i = 0; i < PEDIDOS_POR_DIA; i++) {
      await conexao`
        insert into verificacoes_de_telefone (telefone, resumo_do_codigo, expira_em, criada_em)
        values ('+5531955550000', 'x', now(), now() - interval '2 hours')`;
    }
    expect((await pedirCodigoDeCadastro(banco, '+5531955550000')).limitado).toBe(true);
  });

  it('sem o código conferido, a conta não nasce', async () => {
    const pedido = await pedirCodigoDeCadastro(banco, TELEFONE_DESCONHECIDO);
    if (pedido.limitado) throw new Error('limitado');
    await expect(
      cadastrarPeloSite(banco, { verificacaoId: pedido.verificacaoId, ...dados }),
    ).rejects.toBeInstanceOf(VerificacaoInvalida);
  });

  it('a verificação vale para um cadastro só', async () => {
    const verificacaoId = await verificar(TELEFONE_DESCONHECIDO);
    await cadastrarPeloSite(banco, { verificacaoId, ...dados });
    await expect(
      cadastrarPeloSite(banco, { verificacaoId, ...dados, email: 'outro@x.com' }),
    ).rejects.toBeInstanceOf(VerificacaoInvalida);
  });

  it('e-mail que já tem cadastro é recusado, e nada fica pela metade', async () => {
    const verificacaoId = await verificar(TELEFONE_DESCONHECIDO);
    await expect(
      cadastrarPeloSite(banco, { verificacaoId, ...dados, email: 'MARCOS@padaria.com' }),
    ).rejects.toBeInstanceOf(EmailJaCadastrado);
    const contatos =
      await conexao`select 1 from contatos where telefone = ${TELEFONE_DESCONHECIDO}`;
    expect(contatos).toHaveLength(0);
  });

  it('cinco tentativas erradas e a verificação morre', async () => {
    const pedido = await pedirCodigoDeCadastro(banco, TELEFONE_DESCONHECIDO);
    if (pedido.limitado) throw new Error('limitado');
    for (let i = 0; i < TENTATIVAS_POR_CODIGO; i++) {
      await conferirCodigoDeCadastro(banco, {
        verificacaoId: pedido.verificacaoId,
        codigo: errado(pedido.codigo),
      });
    }
    expect(
      await conferirCodigoDeCadastro(banco, {
        verificacaoId: pedido.verificacaoId,
        codigo: pedido.codigo,
      }),
    ).toEqual({ ok: false });
  });

  it('reenviar mata a verificação anterior', async () => {
    const primeiro = await pedirCodigoDeCadastro(banco, TELEFONE_DESCONHECIDO);
    await pedirCodigoDeCadastro(banco, TELEFONE_DESCONHECIDO);
    if (primeiro.limitado) throw new Error('limitado');
    expect(
      await conferirCodigoDeCadastro(banco, {
        verificacaoId: primeiro.verificacaoId,
        codigo: primeiro.codigo,
      }),
    ).toEqual({ ok: false });
  });

  it('o quarto pedido em dez minutos para o mesmo número é recusado', async () => {
    for (let i = 0; i < 3; i++) {
      expect((await pedirCodigoDeCadastro(banco, TELEFONE_DESCONHECIDO)).limitado).toBe(false);
    }
    expect((await pedirCodigoDeCadastro(banco, TELEFONE_DESCONHECIDO)).limitado).toBe(true);
  });
});
