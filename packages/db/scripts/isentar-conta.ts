/**
 * Marca um negócio como isento de taxa — a conta de teste do beta (ADR-0020,
 * emenda 1).
 *
 * Uso:
 *   pnpm --filter @marketize/db isentar-conta --email marco@exemplo.com --motivo "conta de teste do beta"
 *   pnpm --filter @marketize/db isentar-conta --email marco@exemplo.com --desfazer
 *
 * A isenção **continua com o teto**: a conta não paga a taxa, mas a campanha
 * nasce com o orçamento total lido de volta, como qualquer outra. E cada
 * mudança vai para o `audit_log` com o motivo — isenção sem rastro é desconto
 * que ninguém sabe quem deu.
 *
 * Isenta todos os negócios do e-mail. No beta, cada pessoa tem um.
 */
import { eq } from 'drizzle-orm';
import { criarBanco, criarConexao } from '../src/client';
import { comContexto } from '../src/contexto';
import { definirControlesDaConta } from '../src/campanhas';
import { accounts, users, usuariosContas } from '../src/schema/index';

function argumento(nome: string): string | undefined {
  const indice = process.argv.indexOf(`--${nome}`);
  return indice === -1 ? undefined : process.argv[indice + 1];
}

async function main(): Promise<void> {
  const email = argumento('email')?.trim().toLowerCase();
  const desfazer = process.argv.includes('--desfazer');
  const motivo = argumento('motivo') ?? (desfazer ? 'fim da isenção' : 'conta de teste do beta');
  if (email === undefined)
    throw new Error('Falta --email. Ver o comentário no topo deste arquivo.');

  const conexao = criarConexao();
  const banco = criarBanco(conexao);
  try {
    const negocios = await comContexto(banco, { papel: 'sistema', motivo: 'isentar conta' }, (tx) =>
      tx
        .select({ id: accounts.id, nome: accounts.nome })
        .from(users)
        .innerJoin(usuariosContas, eq(usuariosContas.userId, users.id))
        .innerJoin(accounts, eq(accounts.id, usuariosContas.accountId))
        .where(eq(users.email, email)),
    );
    if (negocios.length === 0) throw new Error(`Nenhum negócio com o e-mail ${email}.`);

    for (const negocio of negocios) {
      await definirControlesDaConta(banco, {
        accountId: negocio.id,
        mudanca: { isentaDeTaxa: !desfazer },
        quem: { papel: 'sistema', motivo: `${motivo} (script isentar-conta)` },
      });
      console.log(`${desfazer ? 'Isenção removida' : 'Isenta'}: ${negocio.nome}`);
    }
  } finally {
    await conexao.end();
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
