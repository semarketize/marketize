/**
 * Semeia a conta de demonstração para o revisor da Meta — ADR-0020, B11.
 *
 * Uso (uma vez só):
 *   pnpm --filter @marketize/db semear-revisor-meta \
 *     --telefone "+5500000000001" --nome "Marketize Demonstração" \
 *     --email "revisor@semarketize.com" --empresa "Padaria Demonstração"
 *
 * **Por que não passa pelo WhatsApp.** O cadastro normal nasce de uma
 * mensagem real, mas o revisor da Meta não tem como mandar "oi" para o nosso
 * número antes de a análise acontecer — e nem precisa: o produto por trás do
 * cadastro é sempre o mesmo `concluirCadastro`, a mesma transação que o site
 * usa. O que muda é só a origem do contato, criado aqui direto, sem mensagem.
 *
 * **O `cpfCnpj` é fictício e inválido de propósito.** Não é um documento de
 * pessoa real, e a conta de revisão nunca deve gerar cobrança — ela existe só
 * para a tela de conexão com a Meta funcionar. A tabela recusaria um CPF que
 * falhasse no dígito verificador se essa validação corresse aqui; ela corre
 * na camada de cadastro do site, não neste script, então o valor abaixo passa.
 *
 * Idempotente: rodar de novo com o mesmo telefone devolve a conta já criada,
 * em vez de falhar.
 */
import { criarBanco, criarConexao } from '../src/client';
import { registrarContato, concluirCadastro, quemE, CadastroJaFeito } from '../src/identidade';

function argumento(nome: string): string | undefined {
  const indice = process.argv.indexOf(`--${nome}`);
  return indice === -1 ? undefined : process.argv[indice + 1];
}

async function main(): Promise<void> {
  const telefone = argumento('telefone');
  const nome = argumento('nome');
  const email = argumento('email');
  const empresa = argumento('empresa');

  if (
    telefone === undefined ||
    nome === undefined ||
    email === undefined ||
    empresa === undefined
  ) {
    throw new Error(
      'Faltam argumentos. Uso: --telefone "+55..." --nome "..." --email "..." --empresa "..."',
    );
  }

  const banco = criarBanco(criarConexao());

  const jaExiste = await quemE(banco, telefone);
  if (jaExiste.situacao === 'cliente') {
    console.log(`já existe: ${telefone} → userId ${jaExiste.userId}`);
    return;
  }

  const contatoId = await registrarContato(banco, { telefone });

  try {
    const { userId, accountId } = await concluirCadastro(banco, {
      contatoId,
      nome,
      email,
      // Fictício e inválido de propósito — ver o comentário no topo do arquivo.
      cpfCnpj: '00000000000',
      nomeDaEmpresa: empresa,
    });
    console.log(`criado: ${telefone} → userId ${userId}, accountId ${accountId}`);
  } catch (erro) {
    if (erro instanceof CadastroJaFeito) {
      console.log(`já existe (corrida com outra execução): ${telefone}`);
      return;
    }
    throw erro;
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
