/**
 * Dá uma senha ao papel da página de captação e imprime a conexão pronta.
 *
 *   pnpm senha:captacao
 *
 * A migration 0012 cria `marketize_captura_app` **sem senha**, de propósito:
 * senha não entra em arquivo que vai para o GitHub. Este script fecha esse
 * buraco sem ninguém precisar inventar uma senha nem montar uma string de
 * conexão à mão — que são as duas partes onde um erro de digitação só aparece
 * depois, com o site no ar e o lead indo para o arquivo em silêncio.
 *
 * Ele conecta com `DATABASE_URL_ADMIN` (o papel `postgres`), que é o mesmo que
 * aplica as migrations.
 *
 * **A senha aparece uma vez, na tela.** Não é gravada em lugar nenhum: nem em
 * arquivo, nem no `.env`, nem no histórico do banco. Copie para o gerenciador
 * de senhas e para a Hostinger, e feche o terminal.
 */
import { randomBytes } from 'node:crypto';
import { URL } from 'node:url';
import postgres from 'postgres';

const PAPEL = 'marketize_captura_app';

const admin = process.env.DATABASE_URL_ADMIN;
const app = process.env.DATABASE_URL;

if (admin === undefined || admin.trim() === '') {
  console.error('DATABASE_URL_ADMIN não está no ambiente. Rode com o .env carregado.');
  process.exit(1);
}
if (app === undefined || app.trim() === '') {
  console.error('DATABASE_URL não está no ambiente — preciso dela para montar a conexão nova.');
  process.exit(1);
}

/**
 * Senha de 32 caracteres sem símbolo.
 *
 * Sem símbolo de propósito: a senha vai dentro de uma URL, e `@`, `/` ou `:`
 * ali quebram o endereço de um jeito que o erro não diz. Trinta e dois
 * caracteres de letra e número já são mais entropia do que qualquer ataque
 * contra um pooler alcança.
 */
function senhaForte() {
  const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = randomBytes(32);
  return [...bytes].map((b) => alfabeto[b % alfabeto.length]).join('');
}

const sql = postgres(admin, { prepare: false });

const [existe] = await sql`select 1 as sim from pg_roles where rolname = ${PAPEL}`;
if (existe === undefined) {
  console.error(
    `O papel ${PAPEL} não existe neste banco.\n` +
      'Isso quer dizer que a migration 0012 ainda não foi aplicada aqui.\n' +
      'Rode `pnpm db:migrate` primeiro.',
  );
  await sql.end();
  process.exit(1);
}

const senha = senhaForte();

// `alter role` não aceita a senha como parâmetro, então ela vai no comando —
// e por isso o alfabeto acima não tem aspas nem barra invertida.
await sql.unsafe(`alter role ${PAPEL} with login password '${senha}'`);

// A conexão nova é a do app com o usuário e a senha trocados: mesmo servidor,
// mesma porta do pooler, mesmo banco.
const url = new URL(app);
const projeto = (url.username.split('.')[1] ?? '').trim();
url.username = projeto === '' ? PAPEL : `${PAPEL}.${projeto}`;
url.password = senha;

await sql.end();

console.log(`
──────────────────────────────────────────────────────────────────────

  Pronto. O papel ${PAPEL} agora tem senha.

  COPIE A LINHA ABAIXO. Ela aparece uma vez só.

  Vai na Hostinger, no site finc.semarketize.com, em
  Node.js → Variáveis de ambiente → Adicionar variável,
  com o nome DATABASE_URL:

${url.toString()}

  Guarde também no seu gerenciador de senhas.

  Depois de salvar na Hostinger, clique em Implantar e me avise.

  Esta conexão só sabe criar lead. Ela não lê conta, conversa,
  campanha nem cobrança — nem os leads que ela mesma criou.

──────────────────────────────────────────────────────────────────────
`);
