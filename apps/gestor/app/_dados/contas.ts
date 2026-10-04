import 'server-only';

import { CONTAS } from '@marketize/fixtures';
import type { Conta } from '@marketize/core/dominio';

/**
 * A carteira inteira.
 *
 * É aqui que o gestor difere do cliente de forma mais visível: lá uma função
 * de conta devolve **a** conta da sessão; aqui devolve todas. Quando o banco
 * chegar, esta é a consulta que roda com o papel `operador` — e por isso não
 * dá para reaproveitar o módulo do outro app: a diferença não é de formato, é
 * de quem pode ver o quê.
 */
export async function contas(): Promise<Conta[]> {
  return CONTAS;
}

/** `undefined` para id inexistente. Quem chama decide entre 404 e outra saída. */
export async function conta(id: string): Promise<Conta | undefined> {
  return CONTAS.find((c) => c.id === id);
}

/**
 * A carteira indexada por id, para listas que nomeiam a conta de cada linha.
 *
 * Existe para matar o N+1 antes de ele nascer: a fila e a atividade global
 * desenham dezenas de linhas, cada uma precisando do nome e do avatar da sua
 * conta. Uma busca por linha é uma consulta por linha; isto é uma, e o
 * `Map.get` depois é de graça.
 */
export async function contasPorId(): Promise<Map<string, Conta>> {
  return new Map((await contas()).map((c) => [c.id, c]));
}
