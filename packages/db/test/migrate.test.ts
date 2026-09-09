/**
 * T0.6 — `pnpm db:migrate` aplica em banco limpo sem erro, e o mesmo comando
 * rodado de novo não faz nada. Migration não idempotente é a que quebra o
 * deploy na segunda vez, não na primeira.
 */
import { execFile } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { criarConexao, type Conexao } from '../src/client.js';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero.js';

const executar = promisify(execFile);
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const FUNDACAO = join(RAIZ, 'migrations', '0001_fundacao.sql');

let banco: BancoEfemero;
let conexao: Conexao;

async function migrar(): Promise<{ codigo: number; saida: string }> {
  try {
    const { stdout } = await executar('pnpm', ['exec', 'tsx', 'scripts/migrate.ts'], {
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
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await banco?.encerrar();
});

describe('runner de migrations', () => {
  it('aplica em banco limpo e é idempotente na segunda vez', async () => {
    const primeira = await migrar();
    expect(primeira.codigo).toBe(0);
    expect(primeira.saida).toContain('aplicada: 0001_fundacao.sql');

    const linhas = await conexao<{ contagem: number }[]>`
      select count(*)::int as contagem from public._migrations
    `;
    expect(linhas[0]?.contagem).toBe(1);

    const segunda = await migrar();
    expect(segunda.codigo).toBe(0);
    expect(segunda.saida).not.toContain('aplicada:');
    expect(segunda.saida).toContain('0 nova(s)');
  });

  it('recusa migration que mudou depois de aplicada', async () => {
    const original = readFileSync(FUNDACAO, 'utf8');
    try {
      appendFileSync(FUNDACAO, '\n-- alteração indevida\n');

      const { codigo, saida } = await migrar();

      expect(codigo).toBe(1);
      expect(saida).toContain('mudou depois de aplicada');
    } finally {
      writeFileSync(FUNDACAO, original);
    }
  });
});
