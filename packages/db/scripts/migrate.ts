/**
 * Runner de migrations.
 *
 * SQL escrito à mão, não gerado. As políticas de RLS e os papéis são o núcleo
 * de segurança do produto e precisam ser lidos literalmente por quem audita —
 * DDL gerada reordena e reescreve, e o que se lê deixa de ser o que se aplicou.
 * O teste `schema-espelha-banco` cobre a deriva entre o SQL e o schema Drizzle.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarConexao } from '../src/client';
import { resolverUrlDeAdmin } from '../src/config';

const PASTA = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

async function main(): Promise<void> {
  // Admin, não a conexão da aplicação: este script faz DDL, e o papel do
  // runtime não tem privilégio em `public` de propósito. Ver resolverUrlDeAdmin.
  const conexao = criarConexao(resolverUrlDeAdmin());

  await conexao`
    create table if not exists public._migrations (
      nome      text primary key,
      hash      text not null,
      aplicada_em timestamptz not null default now()
    )
  `;

  const aplicadas = new Map(
    (
      await conexao<{ nome: string; hash: string }[]>`select nome, hash from public._migrations`
    ).map((linha) => [linha.nome, linha.hash]),
  );

  const arquivos = readdirSync(PASTA)
    .filter((nome) => nome.endsWith('.sql'))
    .sort();

  for (const nome of arquivos) {
    const sql = readFileSync(join(PASTA, nome), 'utf8');
    const hash = createHash('sha256').update(sql).digest('hex');
    const jaAplicada = aplicadas.get(nome);

    if (jaAplicada !== undefined) {
      if (jaAplicada !== hash) {
        throw new Error(
          `Migration ${nome} mudou depois de aplicada. ` +
            `Migration aplicada é imutável — crie uma nova em vez de editar esta.`,
        );
      }
      continue;
    }

    // Uma transação por migration: falha no meio não deixa metade aplicada.
    await conexao.begin(async (tx) => {
      await tx.unsafe(sql);
      await tx`insert into public._migrations (nome, hash) values (${nome}, ${hash})`;
    });
    console.log(`aplicada: ${nome}`);
  }

  console.log(`OK: ${arquivos.length} migration(s), ${arquivos.length - aplicadas.size} nova(s).`);
  await conexao.end();
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
