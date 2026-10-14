import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { ProvedorDeAvisos } from '@marketize/ui';
import { lerSessao, sessaoBloqueada } from '../_dados/sessao';
import { Menu } from './Menu';
import { BarraDeDesenvolvimento } from '../_dev/AlternadorDeEstado';
import { contas } from '../_dados/contas';
import { quantasAbertas } from '../_dados/excecoes';

/**
 * **O portão da sessão mora aqui, no layout do grupo** — T0.13.
 *
 * Uma verificação por página seria uma verificação a esquecer: a rota nova de
 * amanhã nasceria aberta e ninguém descobriria até alguém abrir o endereço
 * direto. No layout, toda rota de `(app)` nasce fechada.
 *
 * Diferente do cliente, aqui **os dois estados vão para o mesmo lugar**. Lá a
 * distinção entre "expirou" e "nunca entrou" existe porque quem caiu no meio
 * do uso precisa saber que não perdeu nada. Aqui a sessão dura um dia e quem
 * chega de manhã sabe por que está vendo a tela de entrada — e a tela que
 * explicaria é uma rota a mais na superfície que menos deve ter rotas.
 */
export default async function LayoutDoApp({ children }: { children: ReactNode }) {
  const leitura = await lerSessao();
  if (leitura.estado !== 'valida') redirect('/entrar');

  // **Ter sessão não é poder entrar.** O selo foi emitido antes do bloqueio e
  // continua válido: a assinatura confere e a validade não venceu. Quem decide
  // é o banco. Vale mais aqui que no cliente — um operador desligado ontem
  // enxerga todas as contas até o selo vencer.
  if (await sessaoBloqueada(leitura.sessao.userId)) redirect('/entrar');

  // O menu é cliente — ele lê o caminho atual —, então quem busca é o layout.
  // Buscar aqui é uma vez por sessão de navegação: o layout do grupo não
  // remonta ao trocar de rota.
  // **O contador conta, e não lista.** Trazer a fila inteira aqui só para
  // medir o comprimento dela faria a mesma consulta da `/` duas vezes por
  // navegação — e, pior, gravaria duas leituras na auditoria para uma pessoa
  // que só trocou de tela.
  const [CARTEIRA, abertas] = await Promise.all([contas(), quantasAbertas()]);

  const nomesDasContas = Object.fromEntries(CARTEIRA.map((c) => [c.id, c.nome]));

  return (
    <Menu abertas={abertas} nomesDasContas={nomesDasContas}>
      {/*
        A pilha de avisos envolve o conteúdo: o editor de cursos confirma cada
        salvamento por toast, e é o §4 pedindo continuidade de verbo —
        "Publicar" precisa terminar em "Publicado" em algum lugar.
      */}
      <ProvedorDeAvisos>
        {/*
          `Suspense` porque o alternador lê a URL com `useSearchParams`, e sem
          a fronteira o Next é obrigado a renderizar a árvore inteira sob
          demanda.
        */}
        <Suspense fallback={null}>
          <BarraDeDesenvolvimento />
        </Suspense>

        {children}
      </ProvedorDeAvisos>
    </Menu>
  );
}
