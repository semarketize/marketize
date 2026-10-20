/**
 * Sobe o ambiente inteiro de uma vez: Postgres, migrations, dados semeados e
 * os dois apps.
 *
 *   pnpm dev:completo              sobe tudo, guardando o que já existe
 *   pnpm dev:completo --limpar     recomeça do zero (apaga o banco local)
 *
 * **Você entra uma vez e fica entrado.** O banco mora em `.dev/banco` e
 * sobrevive ao Ctrl-C; o segredo da sessão é fixo em desenvolvimento, então o
 * cookie de 30 dias que você ganhou ontem continua valendo hoje. Da segunda
 * execução em diante é só abrir `localhost:3000` — não há link para copiar.
 *
 * Era o contrário até 05/10/2026: banco em pasta temporária e segredo
 * sorteado a cada execução. Cada reinício derrubava a sessão e exigia copiar
 * um link de uso único do terminal, o que transformava "quero olhar o portal"
 * num pedido a outra pessoa.
 *
 * O link continua sendo impresso **na primeira vez e quando a sessão se
 * perder**, porque ele é o caminho de verdade: é o mesmo que o agente manda
 * pelo WhatsApp, e aqui aparece no terminal só porque não há WhatsApp ligado.
 */
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';
import postgres from 'postgres';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const BANCO = join(RAIZ, '.dev', 'banco');
const PORTA_DO_BANCO = 54_330;
const PORTA_DO_CLIENTE = 3000;
const PORTA_DO_GESTOR = 3001;
const PORTA_DA_FINC = 3002;

/**
 * Fixo, e só aqui.
 *
 * É o que faz a sessão sobreviver ao reinício: o selo é um HMAC, e com um
 * segredo novo a cada execução o cookie de ontem vira assinatura inválida —
 * que a tela mostra, corretamente, como "sua sessão expirou".
 *
 * Em produção isto vem de variável de ambiente e **nunca** daqui. O valor
 * abaixo está em texto no repositório de propósito: ele não protege nada,
 * porque só abre um banco local com dados fictícios.
 */
const SEGREDO_DE_DESENVOLVIMENTO = 'marketize-dev-nao-use-isto-em-producao-0000000000=';

const limpar = process.argv.includes('--limpar');

if (limpar && existsSync(BANCO)) {
  console.log('Apagando o banco local…');
  rmSync(BANCO, { recursive: true, force: true });
}

const primeiraVez = !existsSync(BANCO);
if (primeiraVez) mkdirSync(BANCO, { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: BANCO,
  user: 'postgres',
  password: 'postgres',
  port: PORTA_DO_BANCO,
  persistent: true,
});

const apps = [];

function encerrar() {
  for (const app of apps) app.kill();
  // O banco **não** é apagado: é o que permite continuar de onde parou.
  // Para zerar, `pnpm dev:completo --limpar`.
  pg.stop()
    .catch(() => {})
    .finally(() => process.exit(0));
}

process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);

console.log(primeiraVez ? 'Criando o banco…' : 'Subindo o banco que já existe…');
if (primeiraVez) await pg.initialise();
await pg.start();
if (primeiraVez) await pg.createDatabase('marketize');

const url = `postgresql://postgres:postgres@localhost:${PORTA_DO_BANCO}/marketize`;
const sql = postgres(url);

/*
  As migrations rodam **em toda subida**, e não só na primeira.

  Elas rodavam só quando o banco era criado, e o efeito aparecia muito longe
  da causa: quem acrescentasse uma migration depois de já ter o `.dev/banco`
  via o app quebrar com `relation "..." does not exist` dentro de uma server
  action. Era preciso adivinhar `--limpar`, que apaga a sessão e o dado de
  teste junto.

  O runner é o mesmo de produção — `packages/db/scripts/migrate.ts` —, com o
  registro em `_migrations` que já existia lá: cada arquivo aplica uma vez,
  numa transação, e editar migration aplicada é recusado pelo hash. Dois
  runners para o mesmo schema era a razão de um deles ficar para trás.
*/
console.log('Aplicando as migrations…');
await new Promise((resolver, rejeitar) => {
  // A partir de `packages/db`: o `tsx` é devDependency de lá, e o
  // `node-linker=isolated` do projeto faz questão de que ele não vaze para a
  // raiz. É o mesmo caminho que `check-rls.test.ts` já usa.
  const processo = spawn('pnpm', ['exec', 'tsx', join('scripts', 'migrate.ts')], {
    cwd: join(RAIZ, 'packages', 'db'),
    stdio: 'inherit',
    // As duas URLs apontam para o banco local, **explicitamente**: o runner lê
    // `DATABASE_URL_ADMIN`, e herdá-la do ambiente de quem roda o script
    // poderia aplicar migration no banco de produção.
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_ADMIN: url, NODE_ENV: 'development' },
  });
  processo.on('exit', (codigo) => {
    if (codigo === 0) return resolver();
    /*
      A falha mais provável aqui não é uma migration errada: é um `.dev/banco`
      criado antes de existir o registro `_migrations`. O runner não encontra
      registro nenhum, conclui que nada foi aplicado e tenta a 0001 de novo
      sobre um schema que já existe — e o erro que sai ("column ... does not
      exist") não aponta para lugar nenhum.
    */
    rejeitar(
      new Error(
        `As migrations falharam (${codigo}).\n\n` +
          `  Se o banco de desenvolvimento é anterior ao registro de migrations,\n` +
          `  recrie-o uma vez:  pnpm dev:completo --limpar\n`,
      ),
    );
  });
});

if (primeiraVez) {
  console.log('Semeando um cliente…');
  const [usuario] = await sql`
    insert into users (papel, nome, email, cpf_cnpj)
    values ('cliente', 'Marcos Souza', 'marcos@padariasouza.com.br', '12345678901')
    returning id
  `;
  const [conta] = await sql`insert into accounts (nome) values ('Padaria Souza') returning id`;
  await sql`insert into usuarios_contas (user_id, account_id) values (${usuario.id}, ${conta.id})`;

  await sql`
    insert into contatos (telefone, nome_do_perfil, user_id)
    values ('+5531999998888', 'Marcos Souza', ${usuario.id})
  `;
  await sql`
    insert into contatos (telefone, nome_do_perfil)
    values ('+5511988887777', 'Ana Ribeiro')
  `;
}

/** Um link de verdade: só o resumo vai para o banco, como em produção. */
async function link(telefone, finalidade) {
  const [contato] = await sql`select id from contatos where telefone = ${telefone}`;
  const codigo = randomBytes(32).toString('base64url');
  await sql`
    insert into links_magicos (resumo, contato_id, finalidade, expira_em)
    values (${createHash('sha256').update(codigo).digest('hex')}, ${contato.id},
            ${finalidade}, now() + interval '8 hours')
  `;
  return codigo;
}

const entrada = await link('+5531999998888', 'entrar');
const cadastro = await link('+5511988887777', 'cadastro');
await sql.end();

const cliente = `http://localhost:${PORTA_DO_CLIENTE}`;
const gestor = `http://localhost:${PORTA_DO_GESTOR}`;
const finc = `http://localhost:${PORTA_DA_FINC}`;

console.log(`
──────────────────────────────────────────────────────────────────────

  PORTAL DO CLIENTE     ${cliente}
  PAINEL DO GESTOR      ${gestor}
  PRÉ-CADASTRO FINC     ${finc}   (página externa, sem banco)

  ${
    primeiraVez
      ? `Primeira vez: abra o link abaixo UMA vez para criar a sessão.
  Depois disso é só abrir ${cliente} direto — a sessão
  vale 30 dias e sobrevive ao Ctrl-C.`
      : `Se já entrou alguma vez, abra ${cliente} direto:
  a sessão continua valendo. O link abaixo é a rede, para o caso
  de ter limpado os cookies.`
  }

  ENTRAR          ${cliente}/entrar/${entrada}
  FAZER CADASTRO  ${cliente}/cadastro/${cadastro}   (quiz de 4 passos)

  Os dois são de uso único, como em produção. Rode o script de novo
  para ganhar outros.

  No portal do cliente há, em toda tela, uma barra no topo com os
  quatro estados —
  com dados, vazio, carregando e erro. É por ela que se vê o que
  um cliente novo enxerga, sem precisar de outro banco.

  Ctrl-C derruba os apps e o banco, e **guarda** os dados.
  Para zerar tudo:  pnpm dev:completo --limpar

──────────────────────────────────────────────────────────────────────
`);

const ambiente = {
  ...process.env,
  DATABASE_URL: url,
  DATABASE_URL_ADMIN: url,
  URL_DO_PORTAL: cliente,
  SEGREDO_DA_SESSAO: SEGREDO_DE_DESENVOLVIMENTO,
  // Sem WhatsApp ligado: o envio falha e o erro fica no log, que é o
  // comportamento certo — nenhuma tela depende de a mensagem sair.
  WHATSAPP_PHONE_NUMBER_ID: 'desenvolvimento',
  WHATSAPP_TOKEN: 'desenvolvimento',
  // A página da feira não toca no banco: o que ela precisa é saber de que
  // campanha é (em `localhost` o subdomínio não diz) e onde largar o lead.
  ORIGEM_PADRAO: 'finc',
  ARQUIVO_DE_LEADS: join(RAIZ, '.dev', 'leads-finc.jsonl'),
};

for (const pacote of ['@marketize/cliente', '@marketize/gestor', '@marketize/finc']) {
  const app = spawn('pnpm', ['--filter', pacote, 'dev'], {
    cwd: RAIZ,
    stdio: 'inherit',
    env: ambiente,
  });
  app.on('exit', encerrar);
  apps.push(app);
}
