/**
 * Sobe o ambiente inteiro de uma vez: Postgres efêmero, migrations, um cliente
 * semeado, e o app do cliente apontado para tudo isso.
 *
 * Existe porque o portal passou a exigir sessão (T0.11), e sessão exige banco.
 * Sem este script, abrir o produto em desenvolvimento era três comandos em três
 * terminais, com uma variável de ambiente copiada à mão entre eles — e o
 * primeiro erro de cópia vira "a sessão não funciona" sem nenhuma pista.
 *
 * No fim ele imprime um **link de entrada pronto**. É o mesmo link que o agente
 * mandaria pelo WhatsApp; aqui ele aparece no terminal porque não há WhatsApp
 * ligado em desenvolvimento.
 *
 *   pnpm dev:completo
 *
 * Ctrl-C derruba os dois. O banco é descartável: cada execução começa limpa,
 * que é o que impede um teste de ontem explicar o comportamento de hoje.
 */
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';
import postgres from 'postgres';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS = join(RAIZ, 'packages', 'db', 'migrations');
const PORTA_DO_BANCO = 54_330;
const PORTA_DO_APP = 3000;

const diretorio = mkdtempSync(join(tmpdir(), 'marketize-dev-'));
const pg = new EmbeddedPostgres({
  databaseDir: diretorio,
  user: 'postgres',
  password: 'postgres',
  port: PORTA_DO_BANCO,
  persistent: true,
});

let app;

function encerrar() {
  app?.kill();
  pg.stop()
    .catch(() => {})
    .finally(() => {
      rmSync(diretorio, { recursive: true, force: true });
      process.exit(0);
    });
}

process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);

console.log('Subindo o Postgres…');
await pg.initialise();
await pg.start();
await pg.createDatabase('marketize');

const url = `postgresql://postgres:postgres@localhost:${PORTA_DO_BANCO}/marketize`;
const sql = postgres(url);

console.log('Aplicando as migrations…');
for (const nome of readdirSync(MIGRATIONS)
  .filter((n) => n.endsWith('.sql'))
  .sort()) {
  await sql.unsafe(readFileSync(join(MIGRATIONS, nome), 'utf8'));
}

console.log('Semeando um cliente…');

const [usuario] = await sql`
  insert into users (papel, nome, email, cpf_cnpj)
  values ('cliente', 'Marcos Souza', 'marcos@padariasouza.com.br', '12345678901')
  returning id
`;
const [conta] = await sql`insert into accounts (nome) values ('Padaria Souza') returning id`;
await sql`insert into usuarios_contas (user_id, account_id) values (${usuario.id}, ${conta.id})`;

const [cadastrado] = await sql`
  insert into contatos (telefone, nome_do_perfil, user_id)
  values ('+5531999998888', 'Marcos Souza', ${usuario.id})
  returning id
`;
const [novo] = await sql`
  insert into contatos (telefone, nome_do_perfil)
  values ('+5511988887777', 'Ana Ribeiro')
  returning id
`;

/** Um link de verdade: só o resumo vai para o banco, como em produção. */
async function link(contatoId, finalidade) {
  const codigo = randomBytes(32).toString('base64url');
  await sql`
    insert into links_magicos (resumo, contato_id, finalidade, expira_em)
    values (${createHash('sha256').update(codigo).digest('hex')}, ${contatoId},
            ${finalidade}, now() + interval '8 hours')
  `;
  return codigo;
}

const entrada = await link(cadastrado.id, 'entrar');
const cadastro = await link(novo.id, 'cadastro');
await sql.end();

const base = `http://localhost:${PORTA_DO_APP}`;

console.log(`
──────────────────────────────────────────────────────────────────────

  ENTRAR NO PORTAL  (já cadastrado — cria a sessão e cai no Início)

  ${base}/entrar/${entrada}

  FAZER O CADASTRO  (número novo — o quiz de 4 passos)

  ${base}/cadastro/${cadastro}

  Os dois são de uso único, como em produção: depois de abrir, peça
  outro rodando este script de novo. Valem 8 horas em vez de 15
  minutos, só aqui, para a sessão de trabalho não vencer no meio.

──────────────────────────────────────────────────────────────────────
`);

app = spawn('pnpm', ['--filter', '@marketize/cliente', 'dev'], {
  cwd: RAIZ,
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: url,
    URL_DO_PORTAL: base,
    SEGREDO_DA_SESSAO: randomBytes(48).toString('base64'),
    // Sem WhatsApp ligado: o envio falha e o erro fica no log, que é o
    // comportamento certo — nenhuma tela depende de a mensagem sair.
    WHATSAPP_PHONE_NUMBER_ID: 'desenvolvimento',
    WHATSAPP_TOKEN: 'desenvolvimento',
  },
});

app.on('exit', encerrar);
