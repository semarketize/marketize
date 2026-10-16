/**
 * A carteira do painel do gestor.
 *
 * É a consulta de maior alcance do produto — ela lê **todas** as contas —, e
 * por isso mora aqui e não no app: o que se prova é que ela audita, que ela
 * não inventa dado que o banco não tem, e que a jornada sai do que a conta fez
 * em vez de uma coluna que alguém esquece de atualizar.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { carteira, nomesDasContas } from '../src/carteira';
import { gravarBriefing as gravarBriefingReal, iniciarPlano } from '../src/agente';
import { BRIEFING_VAZIO } from '@marketize/core/briefing';
import type { Operador } from '../src/acesso-operador';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const padaria = '11111111-1111-4111-8111-111111111111';
const clinica = '22222222-2222-4222-8222-222222222222';
const novata = '33333333-3333-4333-8333-333333333333';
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
  // A ordem importa: `campanhas` referencia `propostas_de_campanha`, que
  // referencia `contatos`. Apagar de fora para dentro é o que impede uma
  // violação de chave estrangeira aqui de sujar o banco para o próximo teste.
  for (const tabela of [
    'campanhas',
    'propostas_de_campanha',
    'contatos',
    'conexoes_meta',
    'planos_estrategicos',
    'contextos_do_negocio',
    'audit_log',
    'accounts',
  ]) {
    await conexao.unsafe(`delete from ${tabela}`);
  }
  await conexao`
    insert into accounts (id, nome) values
      (${padaria}, 'Padaria Souza'), (${clinica}, 'Clínica Bom Sorriso'), (${novata}, 'Loja Nova')`;
  await conexao`insert into contatos (id, telefone) values (${contato}, '+5531999998888')`;
});

/**
 * Grava pela função de produção, e não por SQL cru.
 *
 * É ela que versiona (RF-08), e um `insert` à mão aqui testaria a carteira
 * contra um formato de linha que o produto nunca escreve.
 */
async function gravarBriefing(accountId: string, dados: Partial<typeof BRIEFING_VAZIO>) {
  await gravarBriefingReal(banco, {
    accountId,
    dados: { ...BRIEFING_VAZIO, ...dados },
    origem: 'conversa',
  });
}

describe('a carteira traz o que o banco tem, e nada além', () => {
  it('conta sem briefing vem com os campos nulos — nunca com exemplo', async () => {
    const lida = await carteira(banco, operador);
    const loja = lida.find((c) => c.id === novata);
    expect(loja).toMatchObject({
      nome: 'Loja Nova',
      segmento: null,
      ondeFica: null,
      verbaMensalEmReais: null,
      jornada: 'cadastrada',
      bloqueada: false,
    });
  });

  it('segmento, cidade e verba saem do briefing', async () => {
    await gravarBriefing(padaria, {
      nomeDoNegocio: 'Padaria Souza',
      segmento: 'padaria',
      ondeFica: 'Savassi, BH',
      verbaMensal: 1200,
    });

    const lida = await carteira(banco, operador);
    expect(lida.find((c) => c.id === padaria)).toMatchObject({
      segmento: 'padaria',
      ondeFica: 'Savassi, BH',
      verbaMensalEmReais: 1200,
    });
  });

  /**
   * O briefing é versionado (RF-08). Ler a versão errada mostraria no painel o
   * negócio que o cliente **era**, e é a correção dele que costuma ser o
   * motivo de ele ter escrito.
   */
  it('vale a versão mais recente do briefing, não a primeira', async () => {
    await gravarBriefing(padaria, { segmento: 'padaria', ondeFica: 'Centro' });
    await gravarBriefing(padaria, { segmento: 'padaria e cafeteria', ondeFica: 'Savassi' });

    const lida = await carteira(banco, operador);
    expect(lida.find((c) => c.id === padaria)).toMatchObject({
      segmento: 'padaria e cafeteria',
      ondeFica: 'Savassi',
    });
  });

  it('vem em ordem alfabética, para o operador achar a conta sem procurar', async () => {
    const lida = await carteira(banco, operador);
    expect(lida.map((c) => c.nome)).toEqual(['Clínica Bom Sorriso', 'Loja Nova', 'Padaria Souza']);
  });

  it('a conta suspensa é marcada', async () => {
    await conexao`update accounts set bloqueada_em = now() where id = ${clinica}`;
    const lida = await carteira(banco, operador);
    expect(lida.find((c) => c.id === clinica)?.bloqueada).toBe(true);
    expect(lida.find((c) => c.id === padaria)?.bloqueada).toBe(false);
  });
});

describe('a jornada é derivada do que a conta fez', () => {
  it('briefing gravado move de cadastrada para contexto_completo', async () => {
    await gravarBriefing(padaria, { segmento: 'padaria' });
    const lida = await carteira(banco, operador);
    expect(lida.find((c) => c.id === padaria)?.jornada).toBe('contexto_completo');
  });

  it('plano escrito move para plano_pronto', async () => {
    const contexto = await gravarBriefingReal(banco, {
      accountId: padaria,
      dados: { ...BRIEFING_VAZIO, segmento: 'padaria' },
      origem: 'conversa',
    });
    await iniciarPlano(banco, { accountId: padaria, contextoId: contexto.contextoId });

    const lida = await carteira(banco, operador);
    expect(lida.find((c) => c.id === padaria)?.jornada).toBe('plano_pronto');
  });

  it('conexão com a Meta move para ativando', async () => {
    await conexao`
      insert into conexoes_meta (account_id, token_cifrado, tipo_de_token)
      values (${padaria}, 'cifrado', 'USER')`;
    const lida = await carteira(banco, operador);
    expect(lida.find((c) => c.id === padaria)?.jornada).toBe('ativando');
  });

  /**
   * Campanha ganha de tudo, inclusive de uma conexão que veio depois: quem já
   * subiu campanha está ativa, e mostrá-la como "ativando" no painel diria que
   * falta fazer algo que já foi feito.
   */
  it('campanha ganha de conexão', async () => {
    await conexao`
      insert into conexoes_meta (account_id, token_cifrado, tipo_de_token)
      values (${padaria}, 'cifrado', 'USER')`;
    const [proposta] = await conexao`
      insert into propostas_de_campanha (account_id, contato_id, especificacao, resumo, expira_em)
      values (${padaria}, ${contato}, '{}'::jsonb, 'resumo', now() + interval '1 day')
      returning id`;
    await conexao`
      insert into campanhas (account_id, proposta_id, conta_de_anuncio_id, verba_total_centavos, inicio, termino)
      values (${padaria}, ${proposta?.['id'] as string}, 'act_1', 50000, now(), now() + interval '7 days')`;

    const lida = await carteira(banco, operador);
    expect(lida.find((c) => c.id === padaria)?.jornada).toBe('ativa');
  });
});

describe('a leitura deixa rastro', () => {
  /**
   * O invariante da Fase 0: "todo acesso de operador a dado de cliente grava
   * em `audit_log`". Seis textos do painel afirmavam isso e nada era gravado,
   * porque o app nunca chamava `acesso-operador.ts`. Agora chama.
   */
  it('montar a carteira grava uma leitura, e só uma', async () => {
    await gravarBriefing(padaria, { segmento: 'padaria' });
    await gravarBriefing(clinica, { segmento: 'clínica' });

    await carteira(banco, operador);

    const trilha = await conexao`
      select action, actor_id, actor_papel, metadata from audit_log order by ocorrido_em`;
    expect(trilha).toHaveLength(1);
    expect(trilha[0]).toMatchObject({
      action: 'operador.listou_contas',
      actor_id: operador.id,
      actor_papel: 'operador',
    });
    expect((trilha[0]?.['metadata'] as { quantidade: number }).quantidade).toBe(3);
  });

  /**
   * O enriquecimento não audita de novo, de propósito: ele não é um acesso
   * novo, é a montagem da mesma lista. Uma linha por conta faria abrir a
   * carteira virar dezenas de registros que não respondem nada a mais — e
   * trilha afogada em ruído é trilha que ninguém lê.
   */
  it('e não grava uma linha por conta', async () => {
    await carteira(banco, operador);
    const [contagem] = await conexao`select count(*)::int as n from audit_log`;
    expect(contagem?.['n']).toBe(1);
  });
});

/**
 * `nomesDasContas` existe para a trilha de auditoria pôr nome nas linhas sem
 * fingir um acesso que não houve. O que importa provar é justamente o que ela
 * **não** faz.
 */
describe('nomear contas de uma lista', () => {
  it('devolve só os ids pedidos, e ignora o que não existe', async () => {
    const inexistente = '99999999-9999-4999-8999-999999999999';
    const nomes = await nomesDasContas(banco, [padaria, clinica, inexistente]);

    expect(nomes.get(padaria)).toBe('Padaria Souza');
    expect(nomes.get(clinica)).toBe('Clínica Bom Sorriso');
    expect(nomes.has(inexistente)).toBe(false);

    // `novata` existe no banco e **não** foi pedida. A afirmação é sobre o
    // alcance: isto roda como `sistema`, e o que o mantém honesto é devolver
    // só o que a leitura auditada já tinha trazido.
    expect([...nomes.keys()].sort()).toEqual([padaria, clinica].sort());
  });

  it('não deixa rastro — enriquecer a lista não é um acesso novo', async () => {
    await nomesDasContas(banco, [padaria, clinica]);

    // Com `carteira()` no lugar disto, abrir a tela de auditoria gravaria
    // `operador.listou_contas` — uma linha afirmando um acesso que não houve.
    const [contagem] = await conexao`select count(*)::int as n from audit_log`;
    expect(contagem?.['n']).toBe(0);
  });

  // O atalho da lista vazia poupa uma transação e **não** é observável daqui:
  // `inArray(id, [])` já devolveria vazio. O que se afirma é o resultado.
  it('lista vazia devolve mapa vazio', async () => {
    expect(await nomesDasContas(banco, [])).toEqual(new Map());
  });
});
