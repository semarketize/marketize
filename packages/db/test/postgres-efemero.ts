/**
 * Postgres real e descartável, por suíte.
 *
 * Real porque RLS é imposta pelo motor do banco: um mock provaria que o
 * nosso código chama o que achamos que chama, e nada sobre isolamento.
 * Descartável porque teste que compartilha estado com o anterior mente
 * cedo ou tarde.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

export type BancoEfemero = {
  url: string;
  encerrar: () => Promise<void>;
};

/** Porta alta e aleatória: suítes em paralelo não podem disputar a mesma. */
function portaLivre(): number {
  return 20_000 + Math.floor(Math.random() * 20_000);
}

export async function subirPostgresEfemero(): Promise<BancoEfemero> {
  // Quando DATABASE_URL_TEST já existe (CI, ou um banco seu), usamos ele e
  // não subimos nada. Mesmo teste, dois ambientes.
  const externo = process.env['DATABASE_URL_TEST'];
  if (externo !== undefined && externo.trim() !== '') {
    return { url: externo, encerrar: async () => {} };
  }

  const diretorio = mkdtempSync(join(tmpdir(), 'marketize-pg-'));
  const porta = portaLivre();

  const pg = new EmbeddedPostgres({
    databaseDir: diretorio,
    user: 'postgres',
    password: 'postgres',
    port: porta,
    persistent: false,
  });

  // Não silencie o log do Postgres com `postgresFlags`: o embedded-postgres
  // detecta que o servidor subiu lendo "ready to accept connections" no
  // stdout. Sem a linha, `start()` nunca resolve e o hook estoura o timeout.

  await pg.initialise();
  await pg.start();
  await pg.createDatabase('marketize_test');

  return {
    url: `postgresql://postgres:postgres@localhost:${porta}/marketize_test`,
    encerrar: async () => {
      await pg.stop();
      rmSync(diretorio, { recursive: true, force: true });
    },
  };
}
