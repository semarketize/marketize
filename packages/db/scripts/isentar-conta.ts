/**
 * Marca um negócio como isento de taxa — a conta de teste do beta (ADR-0020,
 * emenda 1).
 *
 * Uso:
 *   pnpm --filter @marketize/db isentar-conta --telefone 75992010016 --motivo "gravação do vídeo da Meta"
 *   pnpm --filter @marketize/db isentar-conta --email marco@exemplo.com --desfazer
 *
 * Pelo e-mail ou pelo número — e o número é o que se sabe de cor, porque é a
 * identidade do produto (ADR-0014). Ele é procurado nas duas grafias do
 * celular brasileiro, com e sem o nono dígito: o WhatsApp guarda muitos
 * números antigos sem ele, e procurar só a grafia digitada acharia zero conta
 * de quem fala com o agente todo dia.
 *
 * A isenção **continua com o teto**: a conta não paga a taxa, mas a campanha
 * nasce com o orçamento total lido de volta, como qualquer outra. E cada
 * mudança vai para o `audit_log` com o motivo — isenção sem rastro é desconto
 * que ninguém sabe quem deu.
 *
 * Isenta **todos** os negócios da pessoa. No beta cada uma tem um, e quando
 * tiver mais de um é justamente o caso em que esquecer o segundo cobraria a
 * taxa de quem a gente disse que não pagaria.
 */
import { eq, inArray } from 'drizzle-orm';
import { grafiasDoNumero, telefoneDigitado } from '@marketize/core/telefone';
import { criarBanco, criarConexao } from '../src/client';
import { comContexto } from '../src/contexto';
import { definirControlesDaConta } from '../src/campanhas';
import { accounts, contatos, users, usuariosContas } from '../src/schema/index';

function argumento(nome: string): string | undefined {
  const indice = process.argv.indexOf(`--${nome}`);
  return indice === -1 ? undefined : process.argv[indice + 1];
}

async function main(): Promise<void> {
  const email = argumento('email')?.trim().toLowerCase();
  const telefone = argumento('telefone')?.trim();
  const desfazer = process.argv.includes('--desfazer');
  const motivo = argumento('motivo') ?? (desfazer ? 'fim da isenção' : 'conta de teste do beta');
  if (email === undefined && telefone === undefined)
    throw new Error('Falta --email ou --telefone. Ver o comentário no topo deste arquivo.');

  const conexao = criarConexao();
  const banco = criarBanco(conexao);
  try {
    const negocios = await comContexto(
      banco,
      { papel: 'sistema', motivo: 'isentar conta' },
      (tx) => {
        const campos = { id: accounts.id, nome: accounts.nome };
        if (telefone !== undefined) {
          return tx
            .selectDistinct(campos)
            .from(contatos)
            .innerJoin(usuariosContas, eq(usuariosContas.userId, contatos.userId))
            .innerJoin(accounts, eq(accounts.id, usuariosContas.accountId))
            .where(inArray(contatos.telefone, grafiasDoNumero(telefoneDigitado(telefone))));
        }
        return tx
          .selectDistinct(campos)
          .from(users)
          .innerJoin(usuariosContas, eq(usuariosContas.userId, users.id))
          .innerJoin(accounts, eq(accounts.id, usuariosContas.accountId))
          .where(eq(users.email, email!));
      },
    );
    if (negocios.length === 0) {
      // Dois motivos possíveis, e eles pedem ações diferentes: o número nunca
      // falou com o agente, ou falou e nunca concluiu o cadastro — um contato
      // sem `user_id` não tem negócio para isentar.
      throw new Error(
        telefone === undefined
          ? `Nenhum negócio com o e-mail ${email!}.`
          : 'Nenhum negócio ligado a esse número. Ou ele nunca falou com o agente, ou o cadastro não foi concluído.',
      );
    }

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
