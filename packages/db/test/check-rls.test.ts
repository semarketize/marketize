/**
 * T0.8 — Prova que o gate de RLS falha quando provocado.
 *
 * O plano da fase pede para "criar tabela sem política num branch e provar
 * que o CI quebra". Isto é a mesma prova, só que automatizada: um
 * experimento manual vale uma vez, um teste vale em todo commit futuro.
 */
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarConexao, type Conexao } from '../src/client.js';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero.js';

const executar = promisify(execFile);
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

let banco: BancoEfemero;
let conexao: Conexao;

type Resultado = { codigo: number; saida: string };

async function rodarCheckRls(): Promise<Resultado> {
  try {
    const { stdout } = await executar('pnpm', ['exec', 'tsx', 'scripts/check-rls.ts'], {
      cwd: RAIZ,
      env: { ...process.env, NODE_ENV: 'test', DATABASE_URL_TEST: banco.url },
    });
    return { codigo: 0, saida: stdout };
  } catch (erro) {
    const falha = erro as { code?: number; stdout?: string; stderr?: string };
    return { codigo: falha.code ?? 1, saida: `${falha.stdout ?? ''}${falha.stderr ?? ''}` };
  }
}

beforeAll(async () => {
  banco = await subirPostgresEfemero();
  conexao = criarConexao(banco.url);
  await conexao.unsafe(readFileSync(join(RAIZ, 'migrations', '0001_fundacao.sql'), 'utf8'));
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await banco?.encerrar();
});

beforeEach(async () => {
  await conexao`drop table if exists public.vazamento`;
});

describe('db:check-rls', () => {
  it('passa no schema da fundação', async () => {
    const { codigo, saida } = await rodarCheckRls();

    expect(codigo).toBe(0);
    expect(saida).toMatch(/OK: \d+ tabela\(s\) com RLS/);
  });

  it('falha quando uma tabela com account_id nasce sem RLS', async () => {
    await conexao`create table public.vazamento (id uuid primary key, account_id uuid not null)`;

    const { codigo, saida } = await rodarCheckRls();

    expect(codigo).toBe(1);
    expect(saida).toContain('vazamento (tem account_id)');
    expect(saida).toMatch(/RLS não habilitada/);
  });

  it('falha quando há RLS mas nenhuma política — negar tudo em silêncio também é bug', async () => {
    await conexao`create table public.vazamento (id uuid primary key, account_id uuid not null)`;
    await conexao`alter table public.vazamento enable row level security`;
    await conexao`alter table public.vazamento force row level security`;

    const { codigo, saida } = await rodarCheckRls();

    expect(codigo).toBe(1);
    expect(saida).toMatch(/sem nenhuma política/);
  });

  it('falha quando falta `force` — sem ele o dono da tabela escapa das políticas', async () => {
    await conexao`create table public.vazamento (id uuid primary key, account_id uuid not null)`;
    await conexao`alter table public.vazamento enable row level security`;
    await conexao`create policy p on public.vazamento for select to marketize_cliente using (true)`;

    const { codigo, saida } = await rodarCheckRls();

    expect(codigo).toBe(1);
    expect(saida).toMatch(/force row level security/);
  });

  it('pega também tabela sem account_id que não declarou isenção', async () => {
    await conexao`create table public.vazamento (id uuid primary key, texto text)`;

    const { codigo, saida } = await rodarCheckRls();

    expect(codigo).toBe(1);
    expect(saida).toContain('sem isenção declarada');
  });
});
