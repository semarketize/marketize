/**
 * Provisiona um operador do painel — T0.13.
 *
 * Uso:
 *   pnpm --filter @marketize/db provisionar-operador \
 *     --email alguem@semarketize.com --nome "Nome" --papel admin
 *
 * **A senha vem por stdin, nunca por argumento.** Argumento aparece em `ps`
 * para qualquer processo da máquina, no histórico do shell e no log de
 * qualquer CI que rode o comando. Com terminal, o script pergunta e não
 * ecoa; sem terminal, lê de um pipe.
 *
 * Idempotente de propósito: rodar de novo troca a senha em vez de falhar com
 * "e-mail já existe". A alternativa manda quem perdeu o acesso mexer no banco
 * à mão, que é pior que qualquer coisa que este script possa fazer.
 */
import { createInterface } from 'node:readline';
import { hashDeSenha, MINIMO_DE_CARACTERES, SenhaInvalida } from '@marketize/auth';
import { criarBanco, criarConexao } from '../src/client';
import { provisionarOperador, type PapelDeOperador } from '../src/operadores';

function argumento(nome: string): string | undefined {
  const indice = process.argv.indexOf(`--${nome}`);
  return indice === -1 ? undefined : process.argv[indice + 1];
}

/** Pergunta sem ecoar. Sem terminal, lê o pipe. */
async function lerSenha(): Promise<string> {
  if (!process.stdin.isTTY) {
    const pedacos: Buffer[] = [];
    for await (const pedaco of process.stdin) pedacos.push(pedaco as Buffer);
    return Buffer.concat(pedacos)
      .toString('utf8')
      .replace(/\r?\n$/, '');
  }

  const leitor = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // `_writeToOutput` vazio é o que apaga o eco: sem isso a senha fica na tela
  // e, pior, no scrollback do terminal de quem rodou.
  (leitor as unknown as { _writeToOutput: (texto: string) => void })._writeToOutput = () => {};
  process.stdout.write('Senha do operador: ');

  return new Promise((resolve) => {
    leitor.question('', (resposta) => {
      process.stdout.write('\n');
      leitor.close();
      resolve(resposta);
    });
  });
}

async function main(): Promise<void> {
  const email = argumento('email');
  const nome = argumento('nome');
  const papel = (argumento('papel') ?? 'operador') as PapelDeOperador;

  if (email === undefined || nome === undefined) {
    throw new Error('Faltam --email e --nome. Ver o comentário no topo deste arquivo.');
  }
  if (papel !== 'operador' && papel !== 'admin') {
    throw new Error(`--papel precisa ser 'operador' ou 'admin'; veio '${papel}'.`);
  }

  const senha = await lerSenha();
  if (senha.trim() === '') throw new Error('Nenhuma senha foi informada.');

  const senhaHash = await hashDeSenha(senha);

  const conexao = criarConexao();
  try {
    const { userId, criado } = await provisionarOperador(criarBanco(conexao), {
      email,
      nome,
      papel,
      senhaHash,
    });

    console.log(`${criado ? 'criado' : 'atualizado'}: ${email} como ${papel}`);
    console.log(`id: ${userId}`);
    console.log('A senha não é exibida nem registrada em log, aqui ou na auditoria.');
    if (!criado) console.log('A senha anterior deixou de valer.');
  } finally {
    await conexao.end();
  }
}

main().catch((erro: unknown) => {
  if (erro instanceof SenhaInvalida) {
    console.error(`Senha recusada: precisa de ao menos ${MINIMO_DE_CARACTERES} caracteres.`);
  } else {
    console.error(erro instanceof Error ? erro.message : erro);
  }
  process.exit(1);
});
