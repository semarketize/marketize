/**
 * O Drizzle embrulha o erro do Postgres em "Failed query: ...", então
 * afirmar sobre a mensagem testa a camada errada. Afirmamos sobre o
 * SQLSTATE, que é do Postgres, é estável e não muda com idioma do servidor.
 */
export const PRIVILEGIO_INSUFICIENTE = '42501';
export const VIOLACAO_DE_CHECK = '23514';

type ErroComCodigo = { code: string; constraint_name?: string };

function temCodigo(valor: unknown): valor is ErroComCodigo {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'code' in valor &&
    typeof (valor as { code: unknown }).code === 'string'
  );
}

/** Percorre a cadeia de `cause` até achar o erro que o Postgres realmente devolveu. */
function erroDoPostgres(erro: unknown): ErroComCodigo | undefined {
  let atual: unknown = erro;
  for (let profundidade = 0; profundidade < 10 && atual !== undefined; profundidade += 1) {
    if (temCodigo(atual)) return atual;
    atual = atual instanceof Error ? atual.cause : undefined;
  }
  return undefined;
}

export async function recusaDoBanco(promessa: Promise<unknown>): Promise<ErroComCodigo> {
  try {
    await promessa;
  } catch (erro) {
    const doPostgres = erroDoPostgres(erro);
    if (doPostgres === undefined) {
      throw new Error(
        `Erro sem SQLSTATE — não veio do Postgres: ${erro instanceof Error ? erro.message : String(erro)}`,
      );
    }
    return doPostgres;
  }
  throw new Error('Esperava recusa do banco, mas a operação foi aceita.');
}
