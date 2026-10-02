import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Conexao } from '../src/client';

export const PASTA_DE_MIGRATIONS = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'migrations',
);

/** Os arquivos de migration, na ordem em que o runner os aplica. */
export function arquivosDeMigration(): string[] {
  return readdirSync(PASTA_DE_MIGRATIONS)
    .filter((nome) => nome.endsWith('.sql'))
    .sort();
}

/**
 * Aplica **todas** as migrations, em ordem.
 *
 * Existe porque as suítes antes nomeavam `0001_fundacao.sql` no código: a
 * segunda migration quebrou três testes que não tinham nada a ver com ela, e
 * quebraria de novo na terceira. Ler a pasta faz o conjunto de testes
 * acompanhar o schema sem ninguém lembrar de atualizá-los.
 */
export async function aplicarMigrations(conexao: Conexao): Promise<void> {
  for (const nome of arquivosDeMigration()) {
    await conexao.unsafe(readFileSync(join(PASTA_DE_MIGRATIONS, nome), 'utf8'));
  }
}
