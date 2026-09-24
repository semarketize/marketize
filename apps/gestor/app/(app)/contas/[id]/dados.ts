import { ATIVIDADE, AUDITORIA, CAMPANHAS, CONTAS, SOLICITACOES } from '@marketize/fixtures';
import { notFound } from 'next/navigation';

/**
 * As sete telas de conta resolvem a mesma coisa no primeiro passo: qual conta
 * é, e o que pertence a ela.
 *
 * **Uma função só, e não sete cópias de `CONTAS.find`.** O dia em que isto
 * virar consulta ao banco, é aqui que a RLS entra — e sete cópias seriam sete
 * lugares para esquecer o filtro. O `notFound()` também mora aqui pelo mesmo
 * motivo: uma tela que esquecesse de chamá-lo renderizaria a conta errada com
 * os dados de ninguém.
 */
export async function carregarConta(params: Promise<{ id: string }>) {
  const { id } = await params;
  const conta = CONTAS.find((c) => c.id === id);

  if (conta === undefined) notFound();

  return {
    conta,
    campanhas: CAMPANHAS.filter((c) => c.contaId === id),
    solicitacoes: SOLICITACOES.filter((s) => s.contaId === id),
    atividade: ATIVIDADE.filter((a) => a.contaId === id),
    auditoria: AUDITORIA.filter((a) => a.contaId === id),
  };
}
