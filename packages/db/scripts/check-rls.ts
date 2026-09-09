/**
 * T0.8 — `pnpm db:check-rls`
 *
 * Falha o CI quando uma tabela com dado de cliente existe sem a proteção que
 * a isola. Este é o primeiro gate de segurança real do projeto (SPEC.md §5.1).
 *
 * Verifica três coisas, porque cada uma sozinha dá falsa confiança:
 *
 *   1. RLS habilitada — sem isso, política nenhuma é avaliada.
 *   2. RLS forçada — sem `force`, o dono da tabela escapa das políticas, e
 *      qualquer conexão que caia no owner enxerga todas as contas.
 *   3. Ao menos uma política — RLS habilitada sem política nega tudo, o que
 *      é seguro mas quebra o produto silenciosamente.
 */
import { criarConexao } from '../src/client.js';

/** Tabelas sem dado de cliente. Cada entrada precisa de justificativa. */
const ISENTAS: Record<string, string> = {
  _migrations: 'controle do runner de migrations; não tem dado de cliente',
};

type Tabela = {
  nome: string;
  rls_habilitada: boolean;
  rls_forcada: boolean;
  politicas: number;
  tem_account_id: boolean;
};

async function main(): Promise<void> {
  const conexao = criarConexao();

  const tabelas = await conexao<Tabela[]>`
    select
      c.relname                                    as nome,
      c.relrowsecurity                             as rls_habilitada,
      c.relforcerowsecurity                        as rls_forcada,
      (select count(*) from pg_policy p where p.polrelid = c.oid)::int as politicas,
      exists (
        select 1 from pg_attribute a
        where a.attrelid = c.oid and a.attname = 'account_id' and a.attnum > 0 and not a.attisdropped
      )                                            as tem_account_id
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname
  `;

  if (tabelas.length === 0) {
    console.error('Nenhuma tabela em public. As migrations foram aplicadas?');
    process.exit(1);
  }

  const problemas: string[] = [];

  for (const tabela of tabelas) {
    if (tabela.nome in ISENTAS) continue;

    // A regra do SPEC.md é nomeada explicitamente para que a saída diga qual
    // invariante quebrou, e não apenas que "algo" quebrou.
    const rotulo = tabela.tem_account_id
      ? `${tabela.nome} (tem account_id)`
      : `${tabela.nome} (em public, sem isenção declarada)`;

    if (!tabela.rls_habilitada) {
      problemas.push(`${rotulo}: RLS não habilitada — nenhuma política é avaliada.`);
      continue;
    }
    if (!tabela.rls_forcada) {
      problemas.push(`${rotulo}: falta 'force row level security' — o dono da tabela escapa.`);
    }
    if (tabela.politicas === 0) {
      problemas.push(`${rotulo}: RLS habilitada sem nenhuma política — nega tudo silenciosamente.`);
    }
  }

  await conexao.end();

  if (problemas.length > 0) {
    console.error('Isolamento incompleto:\n');
    for (const problema of problemas) console.error(`  ${problema}`);
    console.error(
      '\nToda tabela com dado de cliente nasce com RLS e política no mesmo commit.\n' +
        'Se a tabela realmente não tem dado de cliente, declare a isenção com\n' +
        'justificativa em packages/db/scripts/check-rls.ts.',
    );
    process.exit(1);
  }

  const verificadas = tabelas.filter((t) => !(t.nome in ISENTAS));
  const comAccountId = verificadas.filter((t) => t.tem_account_id).length;
  console.log(
    `OK: ${verificadas.length} tabela(s) com RLS habilitada, forçada e com política ` +
      `(${comAccountId} com account_id).`,
  );
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
