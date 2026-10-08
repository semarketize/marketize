/**
 * A porta decide o modo. O pooler do Supabase atende em 6543 (transaction
 * mode); 5432 é conexão direta. Runtime serverless na 5432 esgota o limite
 * de conexões do Postgres, que é a causa nº1 de saturação (ADR-0001, Risco 2).
 */
const PORTA_POOLER = 6543;
const PORTA_DIRETA = 5432;

export type Ambiente = 'producao' | 'desenvolvimento' | 'teste';

export function ambienteAtual(env: NodeJS.ProcessEnv = process.env): Ambiente {
  if (env['NODE_ENV'] === 'production') return 'producao';
  if (env['NODE_ENV'] === 'test' || env['VITEST'] !== undefined) return 'teste';
  return 'desenvolvimento';
}

export class ConfiguracaoInvalida extends Error {
  override readonly name = 'ConfiguracaoInvalida';
}

/**
 * Valida uma string de conexão já escolhida.
 *
 * Fora de teste, conexão direta é recusada aqui e não só no grep do CI: o
 * grep protege o repositório, isto protege o runtime — inclusive contra uma
 * variável de ambiente mal configurada em produção, que o grep nunca veria.
 */
function validar(url: string | undefined, nome: string, ambiente: Ambiente): string {
  if (url === undefined || url.trim() === '') {
    throw new ConfiguracaoInvalida(`${nome} não está definida. Ver .env.example.`);
  }

  let porta: number;
  try {
    const parsed = new URL(url);
    porta = parsed.port === '' ? PORTA_DIRETA : Number(parsed.port);
  } catch {
    throw new ConfiguracaoInvalida('String de conexão não é uma URL válida.');
  }

  // Em teste o banco é um container efêmero por job: um processo, sem
  // concorrência de conexões para o pooler gerenciar.
  if (ambiente !== 'teste' && porta === PORTA_DIRETA) {
    throw new ConfiguracaoInvalida(
      `Conexão direta na porta ${PORTA_DIRETA} recusada. ` +
        `Use o pooler em modo transaction (porta ${PORTA_POOLER}). Ver ADR-0001, Risco 2.`,
    );
  }

  return url;
}

/**
 * A conexão da aplicação: `marketize_app`, que é `noinherit` e não tem grant
 * próprio nenhum. É a única que o runtime usa.
 */
export function resolverUrlDoBanco(env: NodeJS.ProcessEnv = process.env): string {
  const ambiente = ambienteAtual(env);
  const nome = ambiente === 'teste' ? 'DATABASE_URL_TEST' : 'DATABASE_URL';
  return validar(env[nome], nome, ambiente);
}

/**
 * A conexão do runner de migrations, que é outra coisa — e precisa ser.
 *
 * `DATABASE_URL` aponta para o papel da aplicação, e esse papel não tem
 * privilégio em `public` de propósito (ADR-0001). Com ele, a primeira linha do
 * runner responde "permission denied for schema public". A separação em duas
 * variáveis existe para fechar a saída fácil: ao esbarrar nesse erro, o
 * reflexo é dar DDL ao papel da aplicação, e isso esvazia o isolamento do
 * produto inteiro para fazer uma migration passar.
 *
 * Em teste não há o que separar: o Postgres é efêmero por job e a conexão já
 * é a de dono, então o runner usa a mesma string do resto da suíte. É o que
 * mantém o CI e `pnpm test` funcionando sem variável nova.
 */
export function resolverUrlDeAdmin(env: NodeJS.ProcessEnv = process.env): string {
  const ambiente = ambienteAtual(env);
  if (ambiente === 'teste') return resolverUrlDoBanco(env);
  return validar(env['DATABASE_URL_ADMIN'], 'DATABASE_URL_ADMIN', ambiente);
}
