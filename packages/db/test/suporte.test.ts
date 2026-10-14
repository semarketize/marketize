/**
 * O suporte do operador: destravar a entrada, corrigir cadastro, ler e
 * responder a conversa.
 *
 * O que se prova aqui é que o operador **destrava o caminho sem receber a
 * chave** — ele queima os pedidos vivos e a pessoa pede um novo, que chega no
 * WhatsApp dela —, que a correção de cadastro guarda o valor anterior, e que
 * ler conversa deixa rastro.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import {
  conversaDoContato,
  corrigirCadastro,
  destravarEntrada,
  estadoDaEntrada,
  registrarFalaDaEquipe,
  contatoDaConta,
} from '../src/suporte';
import { criarLink } from '../src/links';
import { registrarFala } from '../src/agente';
import type { Operador } from '../src/acesso-operador';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const conta = '11111111-1111-4111-8111-111111111111';
const cliente = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const contato = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const operador: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj)
    values (${operador.id}, 'operador', 'Ana', 'ana@marketize.com', null)`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from conversa_mensagens`;
  await conexao`delete from links_magicos`;
  await conexao`delete from audit_log`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from contatos`;
  await conexao`delete from users where papel = 'cliente'`;
  await conexao`delete from accounts`;

  await conexao`insert into accounts (id, nome) values (${conta}, 'Padaria Souza')`;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj)
    values (${cliente}, 'cliente', 'Marcos Souza', 'm@souza.com.br', '12345678901')`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${cliente}, ${conta})`;
  await conexao`
    insert into contatos (id, telefone, nome_do_perfil, user_id)
    values (${contato}, '+5531999998888', 'Marcos', ${cliente})`;
});

describe('o diagnóstico da entrada', () => {
  it('sem pedido nenhum, não inventa estado', async () => {
    expect(await estadoDaEntrada(banco, contato)).toEqual({});
  });

  it('mostra o pedido vivo, com as tentativas', async () => {
    await criarLink(banco, { contatoId: contato, finalidade: 'entrar' });
    await conexao`update links_magicos set tentativas = 3 where contato_id = ${contato}`;

    const estado = await estadoDaEntrada(banco, contato);
    expect(estado.pedido).toMatchObject({
      finalidade: 'entrar',
      usado: false,
      tentativas: 3,
      esgotado: false,
    });
  });

  /** Na quinta a linha morre: nem o código certo entra mais (ADR-0015 §3). */
  it('na quinta tentativa marca esgotado', async () => {
    await criarLink(banco, { contatoId: contato, finalidade: 'entrar' });
    await conexao`update links_magicos set tentativas = 5 where contato_id = ${contato}`;
    expect((await estadoDaEntrada(banco, contato)).pedido?.esgotado).toBe(true);
  });

  /**
   * A janela de 24 horas da Cloud API, calculada da última fala **da pessoa**.
   * Sem ela a tela deixaria o operador escrever e descobrir depois que não
   * chegou — o único template aprovado é o de código, que não carrega texto.
   */
  it('a janela do WhatsApp conta da última fala da pessoa, não do agente', async () => {
    await registrarFala(banco, { contatoId: contato, papel: 'pessoa', texto: 'oi' });
    await conexao`update conversa_mensagens set criado_em = now() - interval '2 hours'`;
    await registrarFala(banco, { contatoId: contato, papel: 'agente', texto: 'oi!' });

    const estado = await estadoDaEntrada(banco, contato);
    const horasAteFechar = (estado.janelaAbertaAte!.getTime() - Date.now()) / 3_600_000;
    expect(horasAteFechar).toBeGreaterThan(21);
    expect(horasAteFechar).toBeLessThan(23);
  });
});

describe('destravar a entrada', () => {
  /**
   * **O operador destrava o caminho; ele não entrega a chave.** Zerar as
   * tentativas faria das cinco do ADR-0015 um limite de brinquedo — bastaria
   * pedir ao operador para reabrir. Queimar obriga a pessoa a pedir um código
   * novo, que chega no WhatsApp dela, que é a prova de identidade.
   */
  it('queima os pedidos vivos em vez de zerar as tentativas', async () => {
    await criarLink(banco, { contatoId: contato, finalidade: 'entrar' });
    await conexao`update links_magicos set tentativas = 5 where contato_id = ${contato}`;

    const queimados = await destravarEntrada(banco, operador, {
      contatoId: contato,
      accountId: conta,
      motivo: 'cliente errou o código cinco vezes e ligou',
    });

    expect(queimados).toBe(1);
    const [linha] = await conexao`select usado_em, tentativas from links_magicos`;
    expect(linha?.['usado_em']).not.toBeNull();
    // As tentativas continuam gravadas: a linha fica morta, e o histórico dela
    // continua legível para quem for olhar depois.
    expect(linha?.['tentativas']).toBe(5);
  });

  it('não toca pedido já vencido nem já usado', async () => {
    await criarLink(banco, { contatoId: contato, finalidade: 'entrar' });
    await conexao`update links_magicos set expira_em = now() - interval '1 hour'`;
    expect(
      await destravarEntrada(banco, operador, { contatoId: contato, motivo: 'tentando' }),
    ).toBe(0);
  });

  it('exige motivo escrito', async () => {
    await expect(
      destravarEntrada(banco, operador, { contatoId: contato, motivo: '  ' }),
    ).rejects.toThrow(/motivo/);
  });

  it('grava quem destravou, por quê e quantos queimou', async () => {
    await criarLink(banco, { contatoId: contato, finalidade: 'entrar' });
    await destravarEntrada(banco, operador, {
      contatoId: contato,
      accountId: conta,
      motivo: 'perdeu o celular antigo',
    });

    const [registro] = await conexao`
      select actor_id, account_id, target, metadata from audit_log
      where action = 'operador.destravou_entrada'`;
    expect(registro?.['actor_id']).toBe(operador.id);
    expect(registro?.['account_id']).toBe(conta);
    expect(registro?.['target']).toBe(`contato:${contato}`);
    expect(registro?.['metadata']).toMatchObject({ queimados: 1 });
  });
});

describe('corrigir o cadastro', () => {
  /**
   * O cliente **não consegue fazer isto sozinho** — o portal manda "fale com a
   * equipe". Sem este caminho, CPF digitado errado é um cliente que não paga e
   * não tem a quem recorrer.
   */
  it('corrige o CPF e guarda o valor anterior na trilha', async () => {
    const mudou = await corrigirCadastro(banco, operador, {
      userId: cliente,
      accountId: conta,
      mudanca: { cpfCnpj: '98765432100' },
      motivo: 'ele digitou o CPF do sócio',
    });

    expect(mudou).toBe(true);
    const [linha] = await conexao`select cpf_cnpj from users where id = ${cliente}`;
    expect(linha?.['cpf_cnpj']).toBe('98765432100');

    const [registro] = await conexao`
      select metadata from audit_log where action = 'operador.corrigiu_cadastro'`;
    // O anterior, e não o novo: o novo está na tabela, e o anterior só existe
    // aqui depois de sobrescrito.
    expect(registro?.['metadata']).toMatchObject({
      campos: ['cpfCnpj'],
      antes: { cpfCnpj: '12345678901' },
    });
  });

  it('mudança vazia não mexe em nada', async () => {
    expect(
      await corrigirCadastro(banco, operador, {
        userId: cliente,
        mudanca: { nome: '' },
        motivo: 'nada',
      }),
    ).toBe(false);
    const trilha =
      await conexao`select 1 from audit_log where action = 'operador.corrigiu_cadastro'`;
    expect(trilha).toHaveLength(0);
  });

  /** Operador não é cliente, e a correção não é uma porta para mexer em operador. */
  it('não corrige quem não é cliente', async () => {
    expect(
      await corrigirCadastro(banco, operador, {
        userId: operador.id,
        mudanca: { email: 'outro@marketize.com' },
        motivo: 'tentando',
      }),
    ).toBe(false);
  });

  it('exige motivo escrito', async () => {
    await expect(
      corrigirCadastro(banco, operador, {
        userId: cliente,
        mudanca: { nome: 'Outro' },
        motivo: '',
      }),
    ).rejects.toThrow(/motivo/);
  });

  /**
   * **Atribuição em massa, que é o buraco que esta função teria sem a lista.**
   *
   * `mudanca` vem de uma server action — da rede — e o tipo some em tempo de
   * execução. Montar o `set` a partir do que chegou faria `papel` promover um
   * cliente a administrador e `bloqueadoEm` desfazer um bloqueio sem passar
   * por lugar nenhum. A lista roda sobre as chaves **permitidas**, nunca sobre
   * as recebidas: filtrar o que chega deixa passar o que ninguém previu;
   * escolher o que sai, não.
   */
  it('chave fora da lista é ignorada, mesmo vindo junto com uma válida', async () => {
    const forjado = {
      nome: 'Marcos Souza Filho',
      papel: 'admin',
      bloqueadoEm: null,
      email: undefined,
    } as unknown as Parameters<typeof corrigirCadastro>[2]['mudanca'];

    await corrigirCadastro(banco, operador, {
      userId: cliente,
      mudanca: forjado,
      motivo: 'conferindo que só o nome passa',
    });

    const [linha] = await conexao`
      select nome, papel, bloqueado_em from users where id = ${cliente}`;
    expect(linha?.['nome']).toBe('Marcos Souza Filho');
    expect(linha?.['papel']).toBe('cliente');

    const [registro] = await conexao`
      select metadata from audit_log where action = 'operador.corrigiu_cadastro'`;
    // A trilha também não registra o que não foi aplicado: dizer que `papel`
    // mudou seria pior que não dizer nada.
    expect((registro?.['metadata'] as { campos: string[] }).campos).toEqual(['nome']);
  });

  it('só espaço em branco não conta como mudança', async () => {
    expect(
      await corrigirCadastro(banco, operador, {
        userId: cliente,
        mudanca: { nome: '   ' },
        motivo: 'nada',
      }),
    ).toBe(false);
  });
});

describe('a conversa', () => {
  it('vem em ordem cronológica e deixa rastro de quem leu', async () => {
    await registrarFala(banco, { contatoId: contato, papel: 'pessoa', texto: 'primeira' });
    await registrarFala(banco, { contatoId: contato, papel: 'agente', texto: 'segunda' });

    const falas = await conversaDoContato(banco, operador, {
      contatoId: contato,
      accountId: conta,
    });
    expect(falas.map((f) => f.texto)).toEqual(['primeira', 'segunda']);

    const [registro] = await conexao`
      select actor_id, account_id, metadata from audit_log where action = 'operador.leu_conversa'`;
    expect(registro?.['actor_id']).toBe(operador.id);
    expect(registro?.['account_id']).toBe(conta);
    expect(registro?.['metadata']).toMatchObject({ falas: 2 });
  });

  /**
   * A fala da equipe entra como `agente` e não como um terceiro papel: o
   * histórico é lido pelo modelo, e um papel novo seria um papel que ele não
   * sabe interpretar. Quem fala está dito no texto.
   */
  it('a fala da equipe entra no histórico e é auditada', async () => {
    await registrarFalaDaEquipe(banco, operador, {
      contatoId: contato,
      accountId: conta,
      texto: 'Aqui é a Ana, da equipe. Já reconectei sua conta.',
    });

    const [fala] = await conexao`select papel, texto from conversa_mensagens`;
    expect(fala?.['papel']).toBe('agente');
    expect(fala?.['texto']).toContain('da equipe');

    const [registro] = await conexao`
      select actor_id from audit_log where action = 'operador.mandou_mensagem'`;
    expect(registro?.['actor_id']).toBe(operador.id);
  });
});

describe('achar com quem falar', () => {
  it('a conta leva ao contato e ao telefone', async () => {
    expect(await contatoDaConta(banco, conta)).toMatchObject({
      contatoId: contato,
      telefone: '+5531999998888',
      userId: cliente,
    });
  });

  it('conta sem ninguém devolve indefinido', async () => {
    const vazia = '99999999-9999-4999-8999-999999999999';
    await conexao`insert into accounts (id, nome) values (${vazia}, 'Sem gente')`;
    expect(await contatoDaConta(banco, vazia)).toBeUndefined();
  });
});
