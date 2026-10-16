/**
 * T0.10 — "Teste prova que leitura administrativa de conta de cliente gera
 * registro."
 *
 * E prova também o inverso, que é o que dá valor ao contrato: se a gravação
 * da auditoria falhar, a leitura não acontece. Auditoria que pode ser
 * pulada em caso de erro não é auditoria, é registro de melhor esforço.
 */
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import * as acessoDeOperador from '../src/acesso-operador';
import { comContexto } from '../src/contexto';
import { atoresNaTrilha, trilhaDeAuditoria } from '../src/trilha';
import { auditLog } from '../src/schema/index';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { recusaDoBanco, PRIVILEGIO_INSUFICIENTE } from './recusa';
import { aplicarMigrations } from './aplicar-migrations';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const donoA = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const contaA = '11111111-1111-4111-8111-111111111111';
const contaB = '22222222-2222-4222-8222-222222222222';
const operadora = { id: 'ceceecec-ecec-4ece-8ece-ececececece1', papel: 'operador' } as const;

type LinhaDeAuditoria = {
  action: string;
  target: string;
  account_id: string | null;
  actor_id: string | null;
  actor_papel: string | null;
  metadata: Record<string, unknown>;
};

async function auditoria(): Promise<LinhaDeAuditoria[]> {
  return conexao<LinhaDeAuditoria[]>`
    select action, target, account_id, actor_id, actor_papel, metadata
    from audit_log order by ocorrido_em
  `;
}

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);

  await aplicarMigrations(conexao);
  await conexao`
    insert into accounts (id, nome) values
      (${contaA}, 'Restaurante Alfa'),
      (${contaB}, 'Clínica Beta')
  `;
  await conexao`
    insert into users (id, papel, nome, email, cpf_cnpj) values
      (${donoA},        'cliente',  'Dono Alfa', 'dono@alfa.com.br',         '11111111111'),
      (${operadora.id}, 'operador', 'Operadora', 'operacao@semarketize.com', null)
  `;
  await conexao`insert into usuarios_contas (user_id, account_id) values (${donoA}, ${contaA})`;
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from audit_log`;
});

describe('acesso de operador a dado de cliente', () => {
  it('ler uma conta grava em audit_log, com ator, alvo e conta', async () => {
    const conta = await acessoDeOperador.lerConta(banco, operadora, contaA);
    expect(conta?.nome).toBe('Restaurante Alfa');

    const registros = await auditoria();
    expect(registros).toHaveLength(1);
    expect(registros[0]).toMatchObject({
      action: 'operador.leu_conta',
      target: `account:${contaA}`,
      account_id: contaA,
      actor_id: operadora.id,
      actor_papel: 'operador',
    });
    expect(registros[0]?.metadata).toMatchObject({ encontrada: true });
  });

  it('listar contas grava um registro só, com a quantidade', async () => {
    const contas = await acessoDeOperador.listarContas(banco, operadora);
    expect(contas).toHaveLength(2);

    const registros = await auditoria();
    expect(registros).toHaveLength(1);
    expect(registros[0]?.action).toBe('operador.listou_contas');
    expect(registros[0]?.metadata).toMatchObject({ quantidade: 2 });
  });

  it('ler os usuários de uma conta grava em audit_log', async () => {
    await acessoDeOperador.lerUsuariosDaConta(banco, operadora, contaA);

    const registros = await auditoria();
    expect(registros).toHaveLength(1);
    expect(registros[0]).toMatchObject({
      action: 'operador.leu_usuarios_da_conta',
      target: `account:${contaA}`,
      account_id: contaA,
    });
  });

  it('conta inexistente também deixa rastro — enumerar ids é comportamento auditável', async () => {
    const inexistente = '99999999-9999-4999-8999-999999999999';

    const conta = await acessoDeOperador.lerConta(banco, operadora, inexistente);
    expect(conta).toBeUndefined();

    const registros = await auditoria();
    expect(registros).toHaveLength(1);
    expect(registros[0]?.metadata).toMatchObject({ encontrada: false });
  });

  it('se a auditoria falhar, a leitura inteira volta atrás', async () => {
    // O gatilho força a gravação da auditoria a falhar. Como leitura e
    // registro estão na mesma transação, o acesso inteiro é desfeito — não
    // sobra leitura sem rastro.
    await conexao`
      create or replace function public.falha_auditoria() returns trigger
      language plpgsql as $$ begin raise exception 'auditoria indisponivel'; end $$
    `;
    await conexao`
      create trigger derruba_auditoria before insert on public.audit_log
      for each row execute function public.falha_auditoria()
    `;

    try {
      await expect(acessoDeOperador.lerConta(banco, operadora, contaA)).rejects.toThrow();
      expect(await auditoria()).toHaveLength(0);
    } finally {
      await conexao`drop trigger derruba_auditoria on public.audit_log`;
      await conexao`drop function public.falha_auditoria`;
    }
  });
});

// ---------------------------------------------------------------------------
// A leitura da trilha — P1 do painel do gestor
// ---------------------------------------------------------------------------

/**
 * `audit_log` sempre teve `select` para o operador e nenhuma tela que o lesse:
 * a de auditoria lia fixture. Estes testes cobrem a leitura, e o que eles
 * provam não é "a consulta funciona" — é que ela não ganhou os três atalhos
 * que a tornariam inútil: esconder quem olha, perder o evento sem pessoa, e
 * ler sem deixar rastro.
 */
describe('a trilha, lida pelo operador', () => {
  const outraOperadora = { id: 'cecebebe-ecec-4ece-8ece-ececececece2', papel: 'operador' } as const;
  /** Ator que não tem linha em `users`: o excluído por direito do titular. */
  const excluido = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  const emSetembro = '2026-09-10T14:22:00Z';
  const emOutubro = '2026-10-10T09:00:00Z';
  // Instantes distintos de propósito. Com `ocorrido_em` igual, o desempate é o
  // `id` — um uuid v4, que dá ordem total e estável (o que a paginação pede)
  // mas não cronológica. Teste que semeia empate testa a sorte do uuid.
  const ontem = '2026-10-13T11:05:00Z';
  const agora = '2026-10-14T18:30:00Z';

  async function semear(): Promise<void> {
    await conexao`
      insert into audit_log (account_id, actor_id, actor_papel, action, target, metadata, ocorrido_em) values
        (${contaA}, ${operadora.id},      'operador', 'operador.leu_conta',        ${'account:' + contaA}, '{"encontrada":true}'::jsonb, ${emSetembro}),
        (${contaB}, ${outraOperadora.id}, 'operador', 'operador.pausou_campanha',  ${'campanha:' + contaB}, '{}'::jsonb,                  ${emOutubro}),
        (${contaA}, null,                 null,       'excecao.aberta',            'excecao:x',            '{"tipo":"campanha_falhou"}'::jsonb, ${agora}),
        (${contaA}, ${excluido},          'cliente',  'usuario.bloqueado',         ${'user:' + excluido},  '{}'::jsonb,                  ${ontem})
    `;
  }

  beforeEach(async () => {
    await conexao`
      insert into users (id, papel, nome, email, cpf_cnpj) values
        (${outraOperadora.id}, 'operador', 'Outra Operadora', 'outra@semarketize.com', null)
      on conflict (id) do nothing
    `;
    await semear();
  });

  it('devolve o que foi gravado, da mais recente para a mais antiga', async () => {
    const linhas = await trilhaDeAuditoria(banco, operadora);

    // A quinta é a leitura desta chamada, que entra depois do `select`.
    expect(linhas.map((l) => l.acao)).toEqual([
      'excecao.aberta',
      'usuario.bloqueado',
      'operador.pausou_campanha',
      'operador.leu_conta',
    ]);
  });

  it('nomeia quem agiu, e aguenta o evento sem pessoa', async () => {
    const linhas = await trilhaDeAuditoria(banco, operadora);
    const porAcao = new Map(linhas.map((l) => [l.acao, l]));

    expect(porAcao.get('operador.leu_conta')).toMatchObject({
      atorNome: 'Operadora',
      atorEmail: 'operacao@semarketize.com',
      atorPapel: 'operador',
    });

    // O evento do worker não tem ator, e o `leftJoin` é o que o mantém na
    // tela. Com junção interna ele sumiria — e é justamente o que explica
    // uma exceção aparecendo na fila do operador.
    expect(porAcao.get('excecao.aberta')).toMatchObject({
      atorId: null,
      atorNome: null,
      atorPapel: null,
    });
    expect(porAcao.get('excecao.aberta')?.metadata).toMatchObject({ tipo: 'campanha_falhou' });
  });

  it('a ação de um usuário já excluído continua na trilha, com o id e sem o nome', async () => {
    const linhas = await trilhaDeAuditoria(banco, operadora);
    const bloqueio = linhas.find((l) => l.acao === 'usuario.bloqueado');

    // `audit_log` não tem chave estrangeira para `users` de propósito
    // (migration 0001): exclusão de conta não pode reescrever o histórico.
    expect(bloqueio).toMatchObject({ atorId: excluido, atorNome: null, atorPapel: 'cliente' });
  });

  it('não esconde as ações de quem está olhando', async () => {
    const linhas = await trilhaDeAuditoria(banco, operadora);
    const atores = new Set(linhas.map((l) => l.atorId));

    // O invariante da tela: um operador que não visse as próprias ações
    // teria onde esconder uma.
    expect(atores.has(operadora.id)).toBe(true);
    expect(atores.has(outraOperadora.id)).toBe(true);
  });

  it('a própria leitura entra na trilha, com a quantidade e o alvo global', async () => {
    await trilhaDeAuditoria(banco, operadora);

    const registros = await auditoria();
    const leitura = registros.find((r) => r.action === 'operador.leu_trilha');
    expect(leitura).toMatchObject({
      target: 'plataforma:global',
      account_id: null,
      actor_id: operadora.id,
      actor_papel: 'operador',
    });
    expect(leitura?.metadata).toMatchObject({ quantidade: 4 });
  });

  it('filtrada por conta, nomeia a conta no alvo e deixa a outra fora', async () => {
    const linhas = await trilhaDeAuditoria(banco, operadora, { accountId: contaA });

    expect(linhas).toHaveLength(3);
    expect(linhas.every((l) => l.accountId === contaA)).toBe(true);

    const registros = await auditoria();
    const leitura = registros.find((r) => r.action === 'operador.leu_trilha');
    expect(leitura).toMatchObject({ target: `account:${contaA}`, account_id: contaA });
  });

  it('filtrada por ator, traz só as dele — inclusive quando o ator é quem pediu', async () => {
    const deOutra = await trilhaDeAuditoria(banco, operadora, { atorId: outraOperadora.id });
    expect(deOutra.map((l) => l.acao)).toEqual(['operador.pausou_campanha']);

    // Apontado para si, o filtro traz **também** a leitura de um parágrafo
    // acima: o `leu_trilha` que a chamada anterior gravou. É a prova viva de
    // que ninguém se esconde da própria trilha, nem na consulta que faz nela.
    const dela = await trilhaDeAuditoria(banco, operadora, { atorId: operadora.id });
    expect(dela.map((l) => l.acao)).toEqual(['operador.leu_trilha', 'operador.leu_conta']);
  });

  /**
   * O parâmetro `Date` é o que já pegou três vezes neste trabalho: com `sql`
   * cru o driver não o liga, o `tsc` não vê, e o recorte simplesmente não
   * acontece. Este teste é o que falha quando alguém troca `gte`/`lte` por
   * interpolação.
   */
  it('recorta o período nas duas pontas', async () => {
    const soOutubro = await trilhaDeAuditoria(banco, operadora, {
      desde: new Date('2026-10-01T00:00:00Z'),
    });
    expect(soOutubro.map((l) => l.acao)).not.toContain('operador.leu_conta');
    expect(soOutubro).toHaveLength(3);

    const ateOutubro = await trilhaDeAuditoria(banco, operadora, {
      ate: new Date('2026-10-11T00:00:00Z'),
    });
    expect(ateOutubro.map((l) => l.acao)).toEqual([
      'operador.pausou_campanha',
      'operador.leu_conta',
    ]);
  });

  it('o limite corta, e o que sobra são as mais recentes', async () => {
    const linhas = await trilhaDeAuditoria(banco, operadora, { limite: 2 });
    expect(linhas.map((l) => l.acao)).toEqual(['excecao.aberta', 'usuario.bloqueado']);
  });

  it('o cliente não lê a trilha', async () => {
    const erro = await recusaDoBanco(
      comContexto(banco, { papel: 'cliente', accountId: contaA, userId: donoA }, async (tx) =>
        tx.select().from(auditLog),
      ),
    );
    expect(erro.code).toBe(PRIVILEGIO_INSUFICIENTE);
  });

  it('se a gravação da leitura falhar, a leitura inteira volta atrás', async () => {
    await conexao`
      create or replace function public.falha_auditoria() returns trigger
      language plpgsql as $$ begin raise exception 'auditoria indisponivel'; end $$
    `;
    await conexao`
      create trigger derruba_auditoria before insert on public.audit_log
      for each row execute function public.falha_auditoria()
    `;

    try {
      await expect(trilhaDeAuditoria(banco, operadora)).rejects.toThrow();
    } finally {
      await conexao`drop trigger derruba_auditoria on public.audit_log`;
      await conexao`drop function public.falha_auditoria`;
    }
  });

  it('os atores do período vêm da trilha, contados — e a consulta não deixa rastro', async () => {
    const atores = await atoresNaTrilha(banco, operadora);

    expect(atores.map((a) => a.nome)).toEqual(
      expect.arrayContaining(['Operadora', 'Outra Operadora', `Usuário ${excluido.slice(0, 8)}`]),
    );
    expect(atores.find((a) => a.id === operadora.id)).toMatchObject({ eventos: 1 });

    // Sem ator não entra: "Sistema" não é alguém por quem se filtra.
    expect(atores.every((a) => a.id !== null)).toBe(true);

    // Enriquecimento da mesma tela não audita de novo: as quatro linhas são
    // as semeadas, e nenhuma é de leitura.
    expect((await auditoria()).filter((r) => r.action === 'operador.leu_trilha')).toHaveLength(0);
  });

  it('os atores respeitam o período', async () => {
    const atores = await atoresNaTrilha(banco, operadora, {
      desde: new Date('2026-10-01T00:00:00Z'),
    });
    expect(atores.map((a) => a.id)).not.toContain(operadora.id);
  });
});
