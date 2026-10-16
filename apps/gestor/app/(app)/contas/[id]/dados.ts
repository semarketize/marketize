import { cache } from 'react';
import { notFound } from 'next/navigation';
import { conta as acharConta } from '../../../_dados/contas';

/**
 * As nove telas de conta resolvem a mesma coisa no primeiro passo: qual conta
 * é.
 *
 * **Uma função só, e não nove cópias de `contas().find`.** É aqui que a RLS
 * entra, e nove cópias seriam nove lugares para esquecer o filtro. O
 * `notFound()` também mora aqui pelo mesmo motivo: uma tela que esquecesse de
 * chamá-lo renderizaria a conta errada com os dados de ninguém.
 *
 * **Só a conta, e não mais os cinco pedidos.** Antes isto buscava campanhas,
 * solicitações, atividade e auditoria de uma vez, para todas as abas — o que
 * era de graça com fixture e deixou de ser quando o dado passou a vir do
 * banco: cada aba pagaria quatro consultas das quais usa uma, e as leituras
 * que auditam gravariam uma linha dizendo que alguém abriu a trilha da conta
 * ao abrir, por exemplo, a aba de conversa. **Trilha que registra leitura que
 * não houve é pior que trilha incompleta** — ela afirma o falso. Cada aba
 * agora busca o que mostra.
 *
 * `cache()` do React porque `generateMetadata` e a página chamam isto na mesma
 * requisição: sem ele são duas leituras da carteira e **duas** linhas de
 * `operador.listou_contas` por aba aberta. A chave é o id, não a promessa de
 * `params` — cada chamador recebe uma promessa própria, e memoizar por
 * identidade de objeto não memoizaria nada.
 */
const contaDoPainel = cache(async (id: string) => {
  const conta = await acharConta(id);
  if (conta === undefined) notFound();
  return conta;
});

export async function carregarConta(params: Promise<{ id: string }>) {
  const { id } = await params;
  return { conta: await contaDoPainel(id) };
}
