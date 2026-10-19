/**
 * A campanha na Meta (migration 0007) — o que protege o dinheiro e o token.
 *
 * Cada teste tenta atravessar uma fronteira: o cliente lendo o token, o
 * cliente se isentando da taxa, o formulário apontando para a conta de anúncio
 * de outra pessoa, dois SIM subindo duas campanhas.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import { comContexto } from '../src/contexto';
import {
  aceitarProposta,
  campanhasDaConta,
  concluirCampanha,
  conexaoMetaDaConta,
  controlesDaContaDe,
  definirControlesDaConta,
  definirEstadoDaCampanha,
  escolherAtivosDaMeta,
  gravarConexaoMeta,
  gravarProposta,
  propostaPendente,
  registrarProgressoDaCampanha,
  resumoDaConexaoMeta,
  type OpcoesDaMeta,
} from '../src/campanhas';
import { conexoesMeta, controlesDaConta } from '../src/schema/index';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE } from './recusa';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const contaA = '11111111-1111-4111-8111-111111111111';
const contaB = '22222222-2222-4222-8222-222222222222';
const usuarioA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const contatoA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const comoClienteA = { papel: 'cliente', accountId: contaA, userId: usuarioA } as const;

const OPCOES: OpcoesDaMeta = {
  contas: [
    { id: 'act_111', nome: 'Padaria Souza', moeda: 'BRL', status: 1 },
    { id: 'act_222', nome: 'Pessoal', moeda: 'BRL', status: 1 },
  ],
  paginas: [
    {
      id: 'pg_1',
      nome: 'Padaria Souza',
      instagram: { id: 'ig_1', usuario: 'padariasouza' },
      local: { latitude: -19.9, longitude: -43.9, cidade: 'Belo Horizonte' },
    },
    { id: 'pg_2', nome: 'Página sem Instagram', instagram: undefined, local: undefined },
  ],
};

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);

  await conexao`
    insert into accounts (id, nome) values (${contaA}, 'Padaria Souza'), (${contaB}, 'Clínica Beta')`;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj)
    values (${usuarioA}, 'cliente', 'Marcos', 'marcos@padaria.com', '12345678901')`;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${usuarioA}, ${contaA})`;
  await conexao`
    insert into contatos (id, telefone, nome_do_perfil, user_id)
    values (${contatoA}, '+5531999998888', 'Marcos', ${usuarioA})`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from campanhas`;
  await conexao`delete from propostas_de_campanha`;
  await conexao`delete from conexoes_meta`;
  await conexao`delete from controles_da_conta`;
  for (const accountId of [contaA, contaB]) {
    await gravarConexaoMeta(banco, {
      accountId,
      tokenCifrado: `cifrado-${accountId}`,
      tipoDeToken: 'USER',
      tokenExpiraEm: undefined,
      escopos: ['ads_management'],
      usuarioMetaId: 'u1',
      opcoes: OPCOES,
    });
  }
});

describe('o token não sai do banco para o cliente', () => {
  it('o cliente lê o resumo da própria conexão, sem o token', async () => {
    const resumo = await resumoDaConexaoMeta(banco, { accountId: contaA, userId: usuarioA });
    expect(resumo?.opcoes.contas).toHaveLength(2);
    expect(JSON.stringify(resumo)).not.toContain('cifrado-');
  });

  it('pedir a coluna do token como cliente é recusado pelo banco', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, comoClienteA, (db) =>
        db.select({ token: conexoesMeta.tokenCifrado }).from(conexoesMeta),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('o cliente A não enxerga a conexão do negócio B', async () => {
    const linhas = await comContexto(banco, comoClienteA, (db) =>
      db.select({ accountId: conexoesMeta.accountId }).from(conexoesMeta),
    );
    expect(linhas.map((l) => l.accountId)).toEqual([contaA]);
  });
});

describe('a escolha só entre o que a Meta mostrou', () => {
  it('conta e Página das opções: gravadas, com o Instagram da Página', async () => {
    const r = await escolherAtivosDaMeta(banco, {
      accountId: contaA,
      contaDeAnuncioId: 'act_111',
      paginaId: 'pg_1',
    });
    expect(r).toEqual({ ok: true });
    const conexaoA = await conexaoMetaDaConta(banco, contaA);
    expect(conexaoA).toMatchObject({
      contaDeAnuncioId: 'act_111',
      paginaId: 'pg_1',
      instagramId: 'ig_1',
      moeda: 'BRL',
    });
  });

  it('id que não está nas opções é recusado — o formulário não aponta para conta alheia', async () => {
    expect(
      await escolherAtivosDaMeta(banco, {
        accountId: contaA,
        contaDeAnuncioId: 'act_de_outra_pessoa',
        paginaId: 'pg_1',
      }),
    ).toEqual({ ok: false, motivo: 'fora_das_opcoes' });
  });

  it('Página sem Instagram é recusada aqui, antes de qualquer pagamento (ADR-0012)', async () => {
    expect(
      await escolherAtivosDaMeta(banco, {
        accountId: contaA,
        contaDeAnuncioId: 'act_111',
        paginaId: 'pg_2',
      }),
    ).toEqual({ ok: false, motivo: 'pagina_sem_instagram' });
  });

  it('conectar de novo apaga a escolha anterior', async () => {
    await escolherAtivosDaMeta(banco, {
      accountId: contaA,
      contaDeAnuncioId: 'act_111',
      paginaId: 'pg_1',
    });
    await gravarConexaoMeta(banco, {
      accountId: contaA,
      tokenCifrado: 'outro',
      tipoDeToken: 'USER',
      tokenExpiraEm: undefined,
      escopos: [],
      usuarioMetaId: 'u2',
      opcoes: { contas: [], paginas: [] },
    });
    expect((await conexaoMetaDaConta(banco, contaA))?.contaDeAnuncioId).toBeNull();
  });
});

describe('isenção e interruptor', () => {
  it('nascem desligados', async () => {
    expect(await controlesDaContaDe(banco, contaA)).toEqual({
      isentaDeTaxa: false,
      escritaPausada: false,
    });
  });

  it('o cliente não consegue se isentar — nem ler a tabela ele lê', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, comoClienteA, (db) =>
        db.insert(controlesDaConta).values({ accountId: contaA, isentaDeTaxa: true }),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('cada mudança vai para o audit_log', async () => {
    await definirControlesDaConta(banco, {
      accountId: contaA,
      mudanca: { isentaDeTaxa: true },
      quem: { papel: 'sistema', motivo: 'conta de teste do beta (ADR-0020)' },
    });
    expect((await controlesDaContaDe(banco, contaA)).isentaDeTaxa).toBe(true);
    const registros = await conexao`
      select action, metadata from audit_log
      where account_id = ${contaA} and action = 'controles_da_conta.alterados'`;
    expect(registros).toHaveLength(1);
    expect(registros[0]?.['metadata']).toMatchObject({ mudanca: { isentaDeTaxa: true } });
  });
});

describe('a proposta e o SIM', () => {
  const especificacao = { nome: 'Bolo de pote', verbaTotalEmCentavos: 14000 };
  const aceitar = (propostaId: string) =>
    aceitarProposta(banco, {
      propostaId,
      accountId: contaA,
      contaDeAnuncioId: 'act_111',
      verbaTotalCentavos: 14000,
      inicio: new Date(),
      termino: new Date(Date.now() + 7 * 86_400_000),
    });

  it('uma pendente por negócio: a nova substitui a anterior', async () => {
    const primeira = await gravarProposta(banco, {
      accountId: contaA,
      contatoId: contatoA,
      especificacao,
      resumo: 'primeira',
    });
    await gravarProposta(banco, {
      accountId: contaA,
      contatoId: contatoA,
      especificacao,
      resumo: 'segunda',
    });
    expect((await propostaPendente(banco, contaA))?.resumo).toBe('segunda');
    expect(await aceitar(primeira.propostaId)).toBeUndefined();
  });

  it('dois SIM ao mesmo tempo sobem uma campanha só', async () => {
    const { propostaId } = await gravarProposta(banco, {
      accountId: contaA,
      contatoId: contatoA,
      especificacao,
      resumo: 'r',
    });
    const resultados = await Promise.all([aceitar(propostaId), aceitar(propostaId)]);
    expect(resultados.filter((r) => r !== undefined)).toHaveLength(1);
    const [contagem] = await conexao<{ total: number }[]>`
      select count(*)::int as total from campanhas`;
    expect(contagem?.total).toBe(1);
  });

  it('proposta vencida não sobe', async () => {
    const { propostaId } = await gravarProposta(banco, {
      accountId: contaA,
      contatoId: contatoA,
      especificacao,
      resumo: 'r',
    });
    await conexao`update propostas_de_campanha set expira_em = now() - interval '1 minute'`;
    expect(await propostaPendente(banco, contaA)).toBeUndefined();
    expect(await aceitar(propostaId)).toBeUndefined();
  });

  it('a proposta de um negócio não é aceita em nome de outro', async () => {
    const { propostaId } = await gravarProposta(banco, {
      accountId: contaB,
      contatoId: contatoA,
      especificacao,
      resumo: 'r',
    });
    expect(await aceitar(propostaId)).toBeUndefined();
  });

  it('o cliente não escreve proposta nem campanha', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, comoClienteA, (db) =>
        db.execute(sql`update propostas_de_campanha set estado = 'aceita'`),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });
});

describe('as campanhas da conta, para a tela e para a conversa', () => {
  async function subida(
    accountId = contaA,
    especificacao: Record<string, unknown> = {
      assunto: 'bolo de pote',
      objetivo: 'mensagens',
      postId: 'post_a',
    },
  ) {
    const { propostaId } = await gravarProposta(banco, {
      accountId,
      contatoId: contatoA,
      especificacao,
      resumo: 'r',
    });
    const aceita = await aceitarProposta(banco, {
      propostaId,
      accountId,
      contaDeAnuncioId: 'act_111',
      verbaTotalCentavos: 14000,
      inicio: new Date(),
      termino: new Date(Date.now() + 7 * 86_400_000),
    });
    if (aceita === undefined) throw new Error('não aceitou');
    await registrarProgressoDaCampanha(banco, aceita.campanhaId, { campanhaId: 'camp_1' });
    await concluirCampanha(banco, { campanhaId: aceita.campanhaId, estado: 'no_ar' });
    return aceita.campanhaId;
  }

  it('o cliente vê as dele, com nome, objetivo e o id na Meta', async () => {
    await subida();
    const vistas = await campanhasDaConta(banco, comoClienteA, contaA);
    expect(vistas).toHaveLength(1);
    expect(vistas[0]).toMatchObject({
      estado: 'no_ar',
      nome: 'bolo de pote',
      objetivo: 'mensagens',
      idNaMeta: 'camp_1',
      verbaTotalCentavos: 14000,
    });
  });

  it('proposta anterior a 19/10/2026, que guardava `nome`, continua legível', async () => {
    await subida(contaA, { nome: 'Padaria Souza · bolo', objetivo: 'mensagens' });
    const vistas = await campanhasDaConta(banco, comoClienteA, contaA);
    expect(vistas[0]?.nome).toBe('Padaria Souza · bolo');
  });

  it('o cliente não vê a campanha de outra conta, nem pedindo por ela', async () => {
    await conexao`insert into contatos (telefone) values ('+5531988887777') on conflict do nothing`;
    const [outro] = await conexao`select id from contatos where telefone = '+5531988887777'`;
    const { propostaId } = await gravarProposta(banco, {
      accountId: contaB,
      contatoId: outro?.['id'] as string,
      especificacao: { nome: 'Clínica' },
      resumo: 'r',
    });
    await aceitarProposta(banco, {
      propostaId,
      accountId: contaB,
      contaDeAnuncioId: 'act_222',
      verbaTotalCentavos: 9000,
      inicio: new Date(),
      termino: new Date(Date.now() + 86_400_000),
    });
    expect(await campanhasDaConta(banco, comoClienteA, contaB)).toHaveLength(0);
  });

  it('pausar e retomar só entre no ar e pausada, e só na própria conta', async () => {
    const id = await subida();
    expect(
      await definirEstadoDaCampanha(banco, {
        campanhaId: id,
        accountId: contaB,
        estado: 'pausada',
      }),
    ).toBe(false);
    expect(
      await definirEstadoDaCampanha(banco, {
        campanhaId: id,
        accountId: contaA,
        estado: 'pausada',
      }),
    ).toBe(true);
    expect((await campanhasDaConta(banco, comoClienteA, contaA))[0]?.estado).toBe('pausada');

    await concluirCampanha(banco, { campanhaId: id, estado: 'falhou' });
    expect(
      await definirEstadoDaCampanha(banco, { campanhaId: id, accountId: contaA, estado: 'no_ar' }),
    ).toBe(false);
  });
});
