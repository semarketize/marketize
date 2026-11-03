/**
 * A aba Suporte do gestor (migrations 0014 e 0015) — a lista de todo número
 * que falou com o agente, a conversa aberta e as marcas de quando ela passou
 * para gente.
 *
 * O que se prova aqui é o que a tela promete: que quem nunca se cadastrou
 * aparece, que a busca acha pelo que o operador lembra (nome, negócio, final
 * do telefone), que cada filtro traz quem diz trazer, e que ler nomeia o
 * operador na trilha.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import {
  bloquearNumero,
  contarConversas,
  contatoParaAcao,
  conversaDoSuporte,
  desbloquearNumero,
  liberarContato,
  listarConversas,
  novidadeDoSuporte,
} from '../src/conversas';
import { abrirExcecao, assumirAtendimento, devolverAtendimento } from '../src/operacao';
import { registrarFalaDaEquipe } from '../src/suporte';
import { registrarFala, silenciarContato } from '../src/agente';
import type { Operador } from '../src/acesso-operador';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const conta = '11111111-1111-4111-8111-111111111111';
const cliente = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const contatoCliente = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const contatoCurioso = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const contatoRobo = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const operador: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);

  await conexao`insert into accounts (id, nome) values (${conta}, 'Padaria Souza')`;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj) values
      (${cliente}, 'cliente', 'Marcos Souza', 'marcos@padaria.com', '12345678901'),
      (${operador.id}, 'operador', 'Ana', 'ana@marketize.com', null)`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${cliente}, ${conta})`;
  await conexao`
    insert into contatos (id, telefone, nome_do_perfil, user_id) values
      (${contatoCliente}, '+5531999998888', 'Marcão', ${cliente}),
      (${contatoCurioso}, '+5571988887777', 'Camilla', null),
      (${contatoRobo}, '+5511999910621', null, null)`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from conversa_mensagens`;
  await conexao`delete from excecoes`;
  await conexao`delete from atendimento_humano`;
  await conexao`delete from audit_log`;
  await conexao`delete from numeros_bloqueados where telefone like '+55319%' or telefone like '+55719%'`;
  await conexao`update contatos set silenciado_ate = null`;
});

/** Uma fala com hora marcada, para a ordem da lista não depender de quem gravou primeiro. */
async function fala(
  contatoId: string,
  papel: 'pessoa' | 'agente',
  texto: string,
  minutosAtras: number,
) {
  await conexao`
    insert into conversa_mensagens (contato_id, papel, texto, criado_em)
    values (${contatoId}, ${papel}, ${texto}, now() - ${`${String(minutosAtras)} minutes`}::interval)`;
}

describe('a lista', () => {
  it('traz todo número que falou, da conversa mais recente para a mais antiga', async () => {
    await fala(contatoCliente, 'pessoa', 'quero anunciar', 30);
    await fala(contatoCurioso, 'pessoa', 'quanto custa?', 10);
    await fala(contatoCurioso, 'agente', 'Conversar é de graça.', 9);

    const lista = await listarConversas(banco, operador);

    expect(lista.map((c) => c.contatoId).slice(0, 2)).toEqual([contatoCurioso, contatoCliente]);
    const curioso = lista[0];
    expect(curioso?.cliente).toBe(false);
    expect(curioso?.nome).toBe('Camilla');
    expect(curioso?.ultima).toMatchObject({ papel: 'agente', texto: 'Conversar é de graça.' });
    expect(curioso?.ultima?.em).toBeInstanceOf(Date);
  });

  it('o cliente aparece pelo nome do cadastro, com o negócio dele', async () => {
    await fala(contatoCliente, 'pessoa', 'oi', 1);
    const [primeiro] = await listarConversas(banco, operador);
    expect(primeiro?.nome).toBe('Marcos Souza');
    expect(primeiro?.contas).toEqual([{ id: conta, nome: 'Padaria Souza' }]);
  });

  it.each([
    ['o nome do cadastro', 'marcos', contatoCliente],
    ['o nome do perfil', 'camil', contatoCurioso],
    ['o nome do negócio', 'padaria', contatoCliente],
    ['o final do telefone, com máscara', '9991-0621', contatoRobo],
  ])('a busca acha pelo %s', async (_oQue, busca, esperado) => {
    const lista = await listarConversas(banco, operador, { busca });
    expect(lista.map((c) => c.contatoId)).toEqual([esperado]);
  });

  it('cada filtro traz quem diz trazer, e a contagem bate', async () => {
    await abrirExcecao(banco, {
      chave: `pediu_pessoa:${contatoCurioso}`,
      tipo: 'pediu_pessoa',
      resumo: 'Camilla pediu para falar com a equipe',
      contatoId: contatoCurioso,
    });
    await assumirAtendimento(banco, operador, {
      contatoId: contatoCliente,
      accountId: conta,
      motivo: 'teste',
    });
    await silenciarContato(banco, contatoRobo, new Date(Date.now() + 60 * 60 * 1000));

    const so = async (filtro: Parameters<typeof listarConversas>[2] extends infer F ? F : never) =>
      (await listarConversas(banco, operador, filtro)).map((c) => c.contatoId);

    expect(await so({ filtro: 'pediram_gente' })).toEqual([contatoCurioso]);
    expect(await so({ filtro: 'com_a_equipe' })).toEqual([contatoCliente]);
    expect(await so({ filtro: 'suspeitos' })).toEqual([contatoRobo]);
    expect(await so({ filtro: 'clientes' })).toEqual([contatoCliente]);
    expect((await so({ filtro: 'sem_cadastro' })).sort()).toEqual(
      [contatoCurioso, contatoRobo].sort(),
    );
    // O robô da Claro já está na lista de bloqueio desde a migration 0014.
    expect(await so({ filtro: 'bloqueados' })).toEqual([contatoRobo]);

    const contagem = await contarConversas(banco, operador);
    expect(contagem).toEqual({
      todas: 3,
      pediram_gente: 1,
      com_a_equipe: 1,
      suspeitos: 1,
      clientes: 1,
      sem_cadastro: 2,
      bloqueados: 1,
    });

    const [atendido] = await listarConversas(banco, operador, { filtro: 'com_a_equipe' });
    expect(atendido?.atendente).toBe('Ana');
  });

  it('ler a lista audita; contar, não', async () => {
    await contarConversas(banco, operador);
    expect(await conexao`select 1 from audit_log`).toHaveLength(0);

    await listarConversas(banco, operador);
    const [linha] = await conexao`select action, actor_id from audit_log`;
    expect(linha?.['action']).toBe('operador.listou_conversas');
    expect(linha?.['actor_id']).toBe(operador.id);
  });
});

describe('a conversa aberta', () => {
  it('traz as falas em ordem, com a equipe separada do agente e a entrega de cada uma', async () => {
    await registrarFala(banco, { contatoId: contatoCurioso, papel: 'pessoa', texto: 'oi' });
    await registrarFala(banco, {
      contatoId: contatoCurioso,
      papel: 'agente',
      texto: 'Oi! O que você vende?',
      mensagemId: 'wamid.1',
    });
    await registrarFalaDaEquipe(banco, operador, {
      contatoId: contatoCurioso,
      texto: 'Aqui é a Ana, da Marketize.',
      mensagemId: 'wamid.2',
    });

    const conversa = await conversaDoSuporte(banco, operador, contatoCurioso);

    expect(conversa?.falas.map((f) => [f.papel, f.equipe, f.entrega])).toEqual([
      ['pessoa', null, null],
      ['agente', null, 'enviada'],
      ['agente', 'Ana', 'enviada'],
    ]);
  });

  /**
   * "Ver quando ele transferiu para atendente humano": a pessoa pede, alguém
   * assume, e a conversa volta ao agente. As três marcas, na ordem.
   */
  it('marca quando a pessoa pediu gente, quando alguém assumiu e quando voltou ao agente', async () => {
    await fala(contatoCurioso, 'pessoa', 'quero falar com alguém', 5);
    await abrirExcecao(banco, {
      chave: `pediu_pessoa:${contatoCurioso}`,
      tipo: 'pediu_pessoa',
      resumo: 'Camilla pediu para falar com a equipe',
      contatoId: contatoCurioso,
    });
    await assumirAtendimento(banco, operador, { contatoId: contatoCurioso, motivo: 'ela pediu' });
    await devolverAtendimento(banco, operador, { contatoId: contatoCurioso });

    const conversa = await conversaDoSuporte(banco, operador, contatoCurioso);

    expect(conversa?.eventos.map((e) => e.tipo)).toEqual(['excecao', 'assumida', 'devolvida']);
    expect(conversa?.eventos[1]).toMatchObject({ quem: 'Ana', motivo: 'ela pediu' });
    expect(conversa?.eventos[2]).toMatchObject({ peloPrazo: false });
    expect(conversa?.atendimento).toBeUndefined();
  });

  it('o atendimento aberto aparece com quem assumiu', async () => {
    await assumirAtendimento(banco, operador, {
      contatoId: contatoCliente,
      accountId: conta,
      motivo: 'cliente travado',
    });
    const conversa = await conversaDoSuporte(banco, operador, contatoCliente);
    expect(conversa?.atendimento).toMatchObject({ quem: 'Ana', motivo: 'cliente travado' });
  });

  it('o robô bloqueado aparece com o bloqueio e quantas vezes tentou', async () => {
    const conversa = await conversaDoSuporte(banco, operador, contatoRobo);
    expect(conversa?.bloqueio?.motivo).toContain('Claro');
    expect(conversa?.eventos.some((e) => e.tipo === 'bloqueado')).toBe(true);
  });

  it('ler a conversa audita, com a conta quando ela é uma só', async () => {
    await conversaDoSuporte(banco, operador, contatoCliente);
    const [linha] = await conexao`select action, account_id, target from audit_log`;
    expect(linha?.['action']).toBe('operador.leu_conversa');
    expect(linha?.['account_id']).toBe(conta);
    expect(linha?.['target']).toBe(`contato:${contatoCliente}`);
  });

  it('contato que não existe é undefined', async () => {
    expect(
      await conversaDoSuporte(banco, operador, '99999999-9999-4999-8999-999999999999'),
    ).toBeUndefined();
  });
});

describe('o que uma ação sabe do contato', () => {
  /**
   * O defeito que a tela pegou: em consulta de uma tabela só, o Drizzle
   * escreve a coluna sem o nome da tabela, e dentro de uma subconsulta
   * `"telefone"` passou a ser o telefone **da lista de bloqueio**. Todo contato
   * virava bloqueado, e a equipe não conseguia responder ninguém.
   */
  it('só o número da lista está bloqueado, e a conta é a do próprio contato', async () => {
    await conexao`insert into accounts (id, nome) values ('22222222-2222-4222-8222-222222222222', 'Outra Conta')`;
    try {
      expect(await contatoParaAcao(banco, operador, contatoCurioso)).toEqual({
        telefone: '+5571988887777',
        contaUnica: undefined,
        bloqueado: false,
      });
      expect(await contatoParaAcao(banco, operador, contatoCliente)).toMatchObject({
        contaUnica: conta,
        bloqueado: false,
      });
      expect(await contatoParaAcao(banco, operador, contatoRobo)).toMatchObject({
        bloqueado: true,
      });
    } finally {
      await conexao`delete from accounts where id = '22222222-2222-4222-8222-222222222222'`;
    }
  });

  it('a contagem por filtro não confunde a coluna do contato com a da subconsulta', async () => {
    await abrirExcecao(banco, {
      chave: `pediu_pessoa:${contatoCurioso}`,
      tipo: 'pediu_pessoa',
      resumo: 'Camilla pediu',
      contatoId: contatoCurioso,
    });
    const contagem = await contarConversas(banco, operador);
    expect(contagem.pediram_gente).toBe(1);
    expect(contagem.bloqueados).toBe(1);
    expect(contagem.clientes).toBe(1);
  });
});

describe('bloquear, desbloquear e liberar pela conversa', () => {
  it('bloquear põe na lista, fecha a suspeita aberta e audita', async () => {
    await abrirExcecao(banco, {
      chave: `suspeito_de_robo:${contatoCurioso}`,
      tipo: 'suspeito_de_robo',
      resumo: 'Parece um robô',
      contatoId: contatoCurioso,
    });

    expect(
      await bloquearNumero(banco, operador, { contatoId: contatoCurioso, motivo: 'menu numerado' }),
    ).toEqual({
      telefone: '+5571988887777',
    });

    const [excecao] = await conexao`select estado from excecoes`;
    expect(excecao?.['estado']).toBe('resolvida');
    const acoes =
      await conexao`select action from audit_log where action like 'operador.%' order by ocorrido_em`;
    expect(acoes.map((l) => l['action'])).toEqual([
      'operador.resolveu_excecao',
      'operador.bloqueou_numero',
    ]);
  });

  it('desbloquear tira da lista e diz se a Meta também tinha bloqueado', async () => {
    await bloquearNumero(banco, operador, { contatoId: contatoCurioso, motivo: 'engano' });
    await conexao`update numeros_bloqueados set na_meta_em = now() where telefone = '+5571988887777'`;

    const resultado = await desbloquearNumero(banco, operador, {
      contatoId: contatoCurioso,
      motivo: 'era gente',
    });

    expect(resultado).toEqual({ telefone: '+5571988887777', estavaNaMeta: true });
    expect(
      await conexao`select 1 from numeros_bloqueados where telefone = '+5571988887777'`,
    ).toHaveLength(0);
    expect(
      await desbloquearNumero(banco, operador, { contatoId: contatoCurioso, motivo: 'de novo' }),
    ).toBeUndefined();
  });

  it('"é gente" tira o silêncio e dispensa a suspeita', async () => {
    await silenciarContato(banco, contatoCurioso, new Date(Date.now() + 6 * 60 * 60 * 1000));
    await abrirExcecao(banco, {
      chave: `suspeito_de_robo:${contatoCurioso}`,
      tipo: 'suspeito_de_robo',
      resumo: 'Parece um robô',
      contatoId: contatoCurioso,
    });

    expect(
      await liberarContato(banco, operador, { contatoId: contatoCurioso, motivo: 'é a Camilla' }),
    ).toBe(true);

    const [contato] =
      await conexao`select silenciado_ate from contatos where id = ${contatoCurioso}`;
    expect(contato?.['silenciado_ate']).toBeNull();
    const [excecao] = await conexao`select estado, devolutiva from excecoes`;
    expect(excecao).toMatchObject({ estado: 'dispensada', devolutiva: 'é a Camilla' });
  });

  it('motivo em branco é recusado antes do banco', async () => {
    await expect(
      bloquearNumero(banco, operador, { contatoId: contatoCurioso, motivo: ' ' }),
    ).rejects.toThrow();
    await expect(
      liberarContato(banco, operador, { contatoId: contatoCurioso, motivo: '' }),
    ).rejects.toThrow();
  });
});

describe('a novidade', () => {
  it('o carimbo muda quando chega mensagem, e não audita', async () => {
    const antes = await novidadeDoSuporte(banco, operador);
    await registrarFala(banco, { contatoId: contatoCurioso, papel: 'pessoa', texto: 'oi' });
    const depois = await novidadeDoSuporte(banco, operador);

    expect(depois).not.toBe(antes);
    expect(await conexao`select 1 from audit_log`).toHaveLength(0);
  });
});
