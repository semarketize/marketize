import { notFound } from 'next/navigation';
import { conta as acharConta } from '../../../_dados/contas';
import { campanhasDaConta } from '../../../_dados/campanhas';
import { solicitacoesDaConta } from '../../../_dados/solicitacoes';
import { atividadeDaConta } from '../../../_dados/atividade';
import { auditoriaDaConta } from '../../../_dados/auditoria';

/**
 * As sete telas de conta resolvem a mesma coisa no primeiro passo: qual conta
 * é, e o que pertence a ela.
 *
 * **Uma função só, e não sete cópias de `contas().find`.** O dia em que isto
 * virar consulta ao banco, é aqui que a RLS entra — e sete cópias seriam sete
 * lugares para esquecer o filtro. O `notFound()` também mora aqui pelo mesmo
 * motivo: uma tela que esquecesse de chamá-lo renderizaria a conta errada com
 * os dados de ninguém.
 *
 * Os cinco pedidos saem em paralelo, não em sequência: eles não dependem um do
 * outro, e encadeados viram cinco idas ao banco somadas na latência da tela.
 */
export async function carregarConta(params: Promise<{ id: string }>) {
  const { id } = await params;
  const conta = await acharConta(id);

  if (conta === undefined) notFound();

  const [campanhas, solicitacoes, atividade, auditoria] = await Promise.all([
    campanhasDaConta(id),
    solicitacoesDaConta(id),
    atividadeDaConta(id),
    auditoriaDaConta(id),
  ]);

  return { conta, campanhas, solicitacoes, atividade, auditoria };
}
