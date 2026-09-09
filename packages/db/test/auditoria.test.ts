/**
 * T0.10 — "Teste prova que leitura administrativa de conta de cliente gera
 * registro."
 *
 * E prova também o inverso, que é o que dá valor ao contrato: se a gravação
 * da auditoria falhar, a leitura não acontece. Auditoria que pode ser
 * pulada em caso de erro não é auditoria, é registro de melhor esforço.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client.js';
import * as acessoDeOperador from '../src/acesso-operador.js';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero.js';

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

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

  await conexao.unsafe(readFileSync(join(MIGRATIONS, '0001_fundacao.sql'), 'utf8'));
  await conexao`
    insert into accounts (id, nome) values
      (${contaA}, 'Restaurante Alfa'),
      (${contaB}, 'Clínica Beta')
  `;
  await conexao`
    insert into users (id, account_id, papel, email) values
      (gen_random_uuid(), ${contaA}, 'cliente', 'dono@alfa.com.br'),
      (${operadora.id},   null,      'operador', 'operacao@semarketize.com')
  `;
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
