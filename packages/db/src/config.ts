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
 * Resolve e valida a string de conexão.
 *
 * Fora de teste, conexão direta é recusada aqui e não só no grep do CI: o
 * grep protege o repositório, isto protege o runtime — inclusive contra uma
 * variável de ambiente mal configurada em produção, que o grep nunca veria.
 */
export function resolverUrlDoBanco(env: NodeJS.ProcessEnv = process.env): string {
  const ambiente = ambienteAtual(env);
  const url = ambiente === 'teste' ? env['DATABASE_URL_TEST'] : env['DATABASE_URL'];

  if (url === undefined || url.trim() === '') {
    const nome = ambiente === 'teste' ? 'DATABASE_URL_TEST' : 'DATABASE_URL';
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
