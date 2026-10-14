import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { ProvedorDeAvisos } from '@marketize/ui';
import { lerSessao, sessaoBloqueada } from '../_dados/sessao';
import { Menu } from './Menu';
import { BarraDeDesenvolvimento } from '../_dev/AlternadorDeEstado';
import { contas } from '../_dados/contas';
import { interruptorGeral } from '../_dados/controles';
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
  const [CARTEIRA, abertas, interruptor] = await Promise.all([
    contas(),
    quantasAbertas(),
    interruptorGeral(),
  ]);

  const nomesDasContas = Object.fromEntries(CARTEIRA.map((c) => [c.id, c.nome]));

  return (
    /*
      A pilha de avisos envolve **a moldura**, e não só o conteúdo.
      
      Era por dentro do `Menu`, e com isso a própria moldura ficava acima do
      provedor: o `KillSwitch` mora no rodapé da barra e não tinha como
      anunciar o que acabou de fazer — `useAvisos` ali estourava em tempo de
      execução, coisa que o `tsc` não vê. O §4 pede continuidade de verbo, e o
      controle que para a plataforma inteira é o último que pode agir calado.
    */
    <ProvedorDeAvisos>
      <Menu
        abertas={abertas}
        nomesDasContas={nomesDasContas}
        interrompido={interruptor.escritaPausada}
      >
        {/*
          `Suspense` porque o alternador lê a URL com `useSearchParams`, e sem
          a fronteira o Next é obrigado a renderizar a árvore inteira sob
          demanda.
        */}
        <Suspense fallback={null}>
          <BarraDeDesenvolvimento />
        </Suspense>

        {children}
      </Menu>
    </ProvedorDeAvisos>
  );
}
