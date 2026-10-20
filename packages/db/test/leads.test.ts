/**
 * Os leads da captação — a escrita da página pública e a leitura do CRM.
 *
 * O que estes testes protegem, em ordem de dano: que a página pública não
 * alcance nada além de criar lead, que o funil derivado diga a verdade, e que
 * exportar a lista deixe rastro próprio.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import {
  anotarLead,
  criarEtiqueta,
  desetiquetar,
  etiquetar,
  etiquetasDoPainel,
  leadsNoPainel,
  leadsParaExportar,
  origensComLead,
  quantosLeads,
  registrarLead,
} from '../src/leads';
import { comContexto } from '../src/contexto';
import type { Operador } from '../src/acesso-operador';
import type { LeadCapturado } from '@marketize/core/lead';
import { leads } from '../src/schema/index';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE } from './recusa';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const clienteA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ana: Operador = { id: '0ddddddd-dddd-4ddd-8ddd-dddddddddddd', papel: 'operador' };

const QUANDO = new Date('2026-10-24T13:00:00Z');

type Gravavel = LeadCapturado & { suspeito?: boolean | undefined };

function lead(sobrescrever: Partial<Gravavel> = {}): Gravavel {
  return {
    nome: 'Marcos Souza',
    telefone: '+5531999998888',
    negocio: 'Padaria Souza',
    instagram: 'padariasouza',
    segmento: 'restaurante' as const,
    origem: 'finc',
    consentimentoVersao: 'finc-v1',
    consentimentoEm: QUANDO,
    ...sobrescrever,
  };
}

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
  await conexao`delete from leads_etiquetas`;
  await conexao`delete from leads`;
  await conexao`delete from etiquetas`;
  await conexao`delete from contatos`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from users`;
  await conexao`delete from audit_log`;

  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj) values
      (${clienteA}, 'cliente',  'Marcos', 'marcos@padaria.com',  '12345678901'),
      (${ana.id},   'operador', 'Ana',    'ana@semarketize.com', null)`;
});

describe('a página grava', () => {
  it('o lead entra, ganha a etiqueta da campanha e deixa procedência', async () => {
    await registrarLead(banco, lead());

    const [guardado] = await conexao`select * from leads`;
    expect(guardado?.['nome']).toBe('Marcos Souza');
    expect(guardado?.['telefone']).toBe('+5531999998888');
    expect(guardado?.['enviado_vezes']).toBe(1);

    // A etiqueta da origem nasce com o primeiro lead dela, sem ninguém clicar.
    const [etiqueta] = await conexao`select nome, criado_por from etiquetas`;
    expect(etiqueta?.['nome']).toBe('finc');
    // Nulo quer dizer "foi o sistema" — ninguém da casa criou esta lista.
    expect(etiqueta?.['criado_por']).toBeNull();

    const [registro] = await conexao`select * from audit_log where action = 'lead.capturado'`;
    expect(registro?.['actor_id']).toBeNull();
    expect(registro?.['target']).toBe(`lead:${String(guardado?.['id'])}`);
    expect(registro?.['metadata']).toMatchObject({ origem: 'finc', repetido: false });
  });

  /**
   * Na feira a pessoa preenche duas vezes porque esqueceu que já tinha
   * preenchido. Duas linhas para o mesmo telefone quebrariam a junção com
   * `contatos` e fariam a lista mentir sobre o tamanho do evento.
   */
  it('o mesmo telefone de novo corrige as respostas sem duplicar', async () => {
    await registrarLead(banco, lead());
    await conexao`update leads set criado_em = '2026-10-20T10:00:00Z'`;

    await registrarLead(
      banco,
      lead({
        negocio: 'Padaria Souza Matriz',
        consentimentoVersao: 'finc-v9',
        consentimentoEm: new Date('2026-10-25T18:00:00Z'),
      }),
    );

    const linhas = await conexao`select * from leads`;
    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.['negocio']).toBe('Padaria Souza Matriz');
    expect(linhas[0]?.['enviado_vezes']).toBe(2);

    /*
      **O consentimento e a data de entrada não se mexem.** O que vale é
      quando e com que texto a pessoa concordou da primeira vez; sobrescrever
      apagaria o registro que torna o consentimento defensável.
    */
    expect(linhas[0]?.['consentimento_versao']).toBe('finc-v1');
    expect(new Date(linhas[0]?.['criado_em'] as string).toISOString()).toBe(
      '2026-10-20T10:00:00.000Z',
    );

    // Uma etiqueta só, e uma ligação só.
    expect(await conexao`select * from etiquetas`).toHaveLength(1);
    expect(await conexao`select * from leads_etiquetas`).toHaveLength(1);
  });

  it('telefone fora de E.164 é recusado pelo banco, não só pelo código', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'captura', origem: 'finc' }, async (tx) =>
        tx.execute(
          `select public.registrar_lead('31999998888','N','B',null,'loja','finc','v1',now(),false)`,
        ),
      ),
    );
    expect(erro.code).toBe('23514');
  });
});

/**
 * **A afirmação mais forte do desenho, e por isso a que mais precisa de
 * teste.** A página da feira roda num servidor público; o que importa é o que
 * a credencial dela consegue fazer se aquele servidor cair em mãos erradas.
 */
describe('o papel da captação não alcança mais nada', () => {
  it('sabe executar a função e não sabe ler a tabela', async () => {
    const [p] = await conexao`
      select
        has_function_privilege('marketize_captura',
          'public.registrar_lead(text,text,text,text,text,text,text,timestamptz,boolean)',
          'execute')                                           as pode_registrar,
        has_table_privilege('marketize_captura', 'public.leads',      'select') as le_leads,
        has_table_privilege('marketize_captura', 'public.leads',      'insert') as grava_leads,
        has_table_privilege('marketize_captura', 'public.contatos',   'select') as le_contatos,
        has_table_privilege('marketize_captura', 'public.users',      'select') as le_users,
        has_table_privilege('marketize_captura', 'public.accounts',   'select') as le_contas,
        has_table_privilege('marketize_captura', 'public.audit_log',  'select') as le_trilha,
        has_table_privilege('marketize_captura', 'public.etiquetas',  'select') as le_etiquetas`;

    expect(p?.['pode_registrar']).toBe(true);
    // Nem o lead que ela acabou de criar.
    expect(p?.['le_leads']).toBe(false);
    // Sem `insert` direto: um `update` sem `where` apagaria o conteúdo de todos.
    expect(p?.['grava_leads']).toBe(false);
    expect(p?.['le_contatos']).toBe(false);
    expect(p?.['le_users']).toBe(false);
    expect(p?.['le_contas']).toBe(false);
    expect(p?.['le_trilha']).toBe(false);
    expect(p?.['le_etiquetas']).toBe(false);
  });

  /**
   * A credencial de conexão da página é membro **apenas** de
   * `marketize_captura`. É isto que impede o `set role marketize_operador`
   * que leria a carteira inteira.
   *
   * O teste olha a associação, e não tenta o `set role`: na suíte a sessão é
   * superusuário, e `set role` é conferido contra o usuário da sessão — a
   * tentativa passaria aqui e não provaria nada sobre produção. A associação
   * é o que o Postgres de verdade confere.
   */
  it('a credencial de conexão não é membro de nenhum outro papel', async () => {
    const [m] = await conexao`
      select
        pg_has_role('marketize_captura_app', 'marketize_captura',  'member') as capturar,
        pg_has_role('marketize_captura_app', 'marketize_operador', 'member') as operar,
        pg_has_role('marketize_captura_app', 'marketize_sistema',  'member') as sistema,
        pg_has_role('marketize_captura_app', 'marketize_cliente',  'member') as cliente,
        pg_has_role('marketize_captura_app', 'marketize_app',      'member') as app`;

    expect(m?.['capturar']).toBe(true);
    expect(m?.['operar']).toBe(false);
    expect(m?.['sistema']).toBe(false);
    expect(m?.['cliente']).toBe(false);
    expect(m?.['app']).toBe(false);
  });

  it('o cliente não tem grant nenhum nas três tabelas', async () => {
    const [c] = await conexao`
      select
        has_table_privilege('marketize_cliente', 'public.leads',           'select') as leads,
        has_table_privilege('marketize_cliente', 'public.etiquetas',       'select') as etiquetas,
        has_table_privilege('marketize_cliente', 'public.leads_etiquetas', 'select') as ligacao`;
    expect(c?.['leads']).toBe(false);
    expect(c?.['etiquetas']).toBe(false);
    expect(c?.['ligacao']).toBe(false);
  });

  it('ninguém apaga lead por consulta avulsa', async () => {
    for (const papel of ['marketize_operador', 'marketize_sistema', 'marketize_captura']) {
      const [d] = await conexao`
        select has_table_privilege(${papel}, 'public.leads', 'delete') as apaga`;
      expect(d?.['apaga'], `${papel} não pode apagar lead`).toBe(false);
    }
  });

  it('o papel da captação é recusado ao tentar ler a tabela', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'captura', origem: 'finc' }, async (tx) =>
        tx.select().from(leads),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('o funil sai da junção por telefone', () => {
  beforeEach(async () => {
    await registrarLead(banco, lead({ telefone: '+5531999998888', nome: 'So Lead' }));
    await registrarLead(banco, lead({ telefone: '+5531977776666', nome: 'Ja Falou' }));
    await registrarLead(banco, lead({ telefone: '+5531955554444', nome: 'Virou Cliente' }));

    await conexao`insert into contatos (telefone, nome_do_perfil) values ('+5531977776666', 'Ja Falou')`;
    await conexao`insert into contatos (telefone, nome_do_perfil, user_id)
                  values ('+5531955554444', 'Virou Cliente', ${clienteA})`;
  });

  it('diz quem é só lead, quem falou com o agente e quem virou cliente', async () => {
    const lista = await leadsNoPainel(banco, ana);
    const porNome = Object.fromEntries(lista.map((l) => [l.nome, l.estado]));

    expect(porNome).toEqual({
      'So Lead': 'lead',
      'Ja Falou': 'falou',
      'Virou Cliente': 'cliente',
    });
  });

  /**
   * O filtro de estado vai no SQL, e não num `filter` depois do `limit`:
   * filtrar em memória devolveria uma página mais curta do que cabe, e quem
   * olha concluiria que não há mais leads daquele estado.
   */
  it('o filtro de estado é do banco', async () => {
    expect((await leadsNoPainel(banco, ana, { estado: 'lead' })).map((l) => l.nome)).toEqual([
      'So Lead',
    ]);
    expect((await leadsNoPainel(banco, ana, { estado: 'falou' })).map((l) => l.nome)).toEqual([
      'Ja Falou',
    ]);
    expect((await leadsNoPainel(banco, ana, { estado: 'cliente' })).map((l) => l.nome)).toEqual([
      'Virou Cliente',
    ]);
  });
});

describe('os filtros da tela', () => {
  beforeEach(async () => {
    await registrarLead(
      banco,
      lead({ telefone: '+5531999998888', nome: 'Marcos Souza', negocio: 'Padaria Souza' }),
    );
    await registrarLead(
      banco,
      lead({
        telefone: '+5511988887777',
        nome: 'Ana Ribeiro',
        negocio: 'Clinica Vida',
        origem: 'expo-rio',
      }),
    );
  });

  it('por campanha', async () => {
    expect((await leadsNoPainel(banco, ana, { origem: 'finc' })).map((l) => l.nome)).toEqual([
      'Marcos Souza',
    ]);
    expect(await origensComLead(banco, ana)).toEqual(['expo-rio', 'finc']);
  });

  it('por lista, inclusive a que nasceu da campanha', async () => {
    const [finc] = (await etiquetasDoPainel(banco, ana)).filter((e) => e.nome === 'finc');
    const achados = await leadsNoPainel(banco, ana, { etiquetaId: finc?.id });
    expect(achados.map((l) => l.nome)).toEqual(['Marcos Souza']);
  });

  it('a busca acha por nome, por negócio e por telefone com máscara', async () => {
    expect((await leadsNoPainel(banco, ana, { busca: 'ribeiro' })).map((l) => l.nome)).toEqual([
      'Ana Ribeiro',
    ]);
    expect((await leadsNoPainel(banco, ana, { busca: 'padaria' })).map((l) => l.nome)).toEqual([
      'Marcos Souza',
    ]);
    // Quem procura digita "(11) 98888-7777", não "+5511988887777".
    expect(
      (await leadsNoPainel(banco, ana, { busca: '(11) 98888-7777' })).map((l) => l.nome),
    ).toEqual(['Ana Ribeiro']);
  });

  it('a contagem das listas conta', async () => {
    const todas = await etiquetasDoPainel(banco, ana);
    expect(todas.map((e) => [e.nome, e.quantos])).toEqual([
      ['expo-rio', 1],
      ['finc', 1],
    ]);
    expect(await quantosLeads(banco, ana)).toBe(2);
  });
});

describe('o que o operador faz, e o que fica registrado', () => {
  let leadId: string;

  beforeEach(async () => {
    await registrarLead(banco, lead());
    const [linha] = await conexao`select id from leads`;
    leadId = String(linha?.['id']);
    await conexao`delete from audit_log`;
  });

  it('pôr e tirar de uma lista grava quem mexeu', async () => {
    const nova = await criarEtiqueta(banco, ana, { nome: 'ligar primeiro', cor: 'pendente' });
    await etiquetar(banco, ana, { leadId, etiquetaId: String(nova?.id) });

    const [comEtiqueta] = await leadsNoPainel(banco, ana);
    expect(comEtiqueta?.etiquetas.map((e) => e.nome)).toEqual(['finc', 'ligar primeiro']);

    await desetiquetar(banco, ana, { leadId, etiquetaId: String(nova?.id) });
    const [semEtiqueta] = await leadsNoPainel(banco, ana);
    expect(semEtiqueta?.etiquetas.map((e) => e.nome)).toEqual(['finc']);

    const mexidas = await conexao`
      select metadata from audit_log where action = 'operador.etiquetou_lead' order by ocorrido_em`;
    expect(mexidas.map((m) => (m['metadata'] as Record<string, string>)['o_que'])).toEqual([
      'aplicou',
      'tirou',
    ]);
  });

  /**
   * A nota é texto livre sobre uma pessoa. A auditoria registra que alguém
   * anotou, não o que foi anotado — `metadata` não é lugar de texto livre, e
   * um telefone de terceiro digitado numa observação não deve acabar na
   * trilha também.
   */
  it('a nota do operador não vai para a auditoria', async () => {
    await anotarLead(banco, ana, { leadId, observacao: 'Pediu para ligar depois das 18h' });

    const [registro] =
      await conexao`select metadata from audit_log where action = 'operador.anotou_lead'`;
    expect(JSON.stringify(registro?.['metadata'])).not.toContain('18h');

    const [lido] = await leadsNoPainel(banco, ana);
    expect(lido?.observacao).toBe('Pediu para ligar depois das 18h');
  });

  /**
   * **Exportar não é ler.** Tirar a lista do prédio é o evento mais sensível
   * do módulo, e registrá-lo com a mesma ação da leitura de tela apagaria o
   * único rastro que alguém vai procurar um ano depois.
   */
  it('exportar deixa rastro próprio, com o tamanho e o recorte', async () => {
    await leadsParaExportar(banco, ana, { origem: 'finc' });

    const [registro] = await conexao`
      select actor_id, metadata from audit_log where action = 'operador.exportou_leads'`;
    expect(registro?.['actor_id']).toBe(ana.id);
    expect(registro?.['metadata']).toMatchObject({ quantos: 1, origem: 'finc' });

    // E não se confunde com a leitura da tela.
    expect(await conexao`select 1 from audit_log where action = 'operador.leu_leads'`).toHaveLength(
      0,
    );
  });

  it('o texto da busca não vai para a auditoria', async () => {
    await leadsNoPainel(banco, ana, { busca: 'Marcos Souza' });

    const [registro] =
      await conexao`select metadata from audit_log where action = 'operador.leu_leads'`;
    expect(JSON.stringify(registro?.['metadata'])).not.toContain('Marcos');
    expect(registro?.['metadata']).toMatchObject({ comBusca: true });
  });
});

describe('a trilha separa abrir a lista de abrir uma pessoa', () => {
  it('a ficha de um lead não se registra como leitura do CRM inteiro', async () => {
    await registrarLead(banco, lead());
    const [linha] = await conexao`select id from leads`;
    const id = String(linha?.['id']);
    await conexao`delete from audit_log`;

    await leadsNoPainel(banco, ana, { id });

    const [registro] = await conexao`
      select target, metadata from audit_log where action = 'operador.leu_leads'`;
    /*
      Sem isto, abrir a ficha de uma pessoa gravava `plataforma:global` com
      `quantos: 1` — que numa investigação lê como uma varredura do CRM, e
      some justamente a linha que responde "quem abriu o cadastro dela".
    */
    expect(registro?.['target']).toBe(`lead:${id}`);
    expect(registro?.['metadata']).toMatchObject({ ficha: true });

    await conexao`delete from audit_log`;
    await leadsNoPainel(banco, ana);

    const [daLista] = await conexao`
      select target, metadata from audit_log where action = 'operador.leu_leads'`;
    expect(daLista?.['target']).toBe('plataforma:global');
    expect(daLista?.['metadata']).toMatchObject({ quantos: 1 });
  });
});
