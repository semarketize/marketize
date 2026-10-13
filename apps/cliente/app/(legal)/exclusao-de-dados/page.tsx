import Link from 'next/link';
import { elo } from '@marketize/ui';
import { Documento } from '../Documento';

export const metadata = {
  title: 'Exclusão de dados · Marketize',
  description: 'Como pedir para a Marketize apagar os seus dados, e o que acontece depois.',
};

/**
 * As instruções de exclusão de dados — o endereço que a Meta exige no app de
 * login antes da análise das permissões (L2). Diz o caminho e o prazo, e
 * remete à política de privacidade para o resto, em vez de repetir: duas
 * cópias do mesmo compromisso são como elas passam a discordar.
 */
export default function ExclusaoDeDados() {
  return (
    <Documento
      titulo="Exclusão de dados"
      atualizadoEm="13 de outubro de 2026"
      resumo="Como pedir para a gente apagar os seus dados, e o que acontece depois."
    >
      <h2>Como pedir</h2>
      <p>
        Mande uma mensagem para o agente da Marketize no WhatsApp, do número da sua conta, dizendo
        que quer apagar os seus dados. Se preferir, use o botão de ajuda dentro do painel. O pedido
        vale a partir do número ou da sessão que você usa para entrar — é assim que sabemos que é
        você.
      </p>

      <h2>O que acontece</h2>
      <ul>
        <li>
          <span>
            Respondemos por escrito em até <strong>15 dias</strong>, como pede a LGPD.
          </span>
        </li>
        <li>
          <span>
            Apagamos ou anonimizamos o seu cadastro, os dados do negócio, a conversa e o acesso à
            sua conta de anúncios. O acesso que você deu à Meta é removido do nosso lado; você
            também pode removê-lo nas configurações do Facebook, em Integrações comerciais.
          </span>
        </li>
        <li>
          <span>
            O histórico financeiro é anonimizado, e não apagado, porque guardá-lo é obrigação
            fiscal.
          </span>
        </li>
        <li>
          <span>
            As campanhas que já estão na sua conta de anúncios continuam sendo suas: elas ficam na
            Meta, e você decide o que fazer com elas.
          </span>
        </li>
      </ul>

      <p>
        O que tratamos, por quê e por quanto tempo está na{' '}
        <Link href="/privacidade" className={elo}>
          política de privacidade
        </Link>
        .
      </p>
    </Documento>
  );
}
