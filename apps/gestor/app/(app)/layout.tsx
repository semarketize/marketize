import { Suspense, type ReactNode } from 'react';
import { ProvedorDeAvisos } from '@marketize/ui';
import { Menu } from './Menu';
import { BarraDeDesenvolvimento } from '../_dev/AlternadorDeEstado';
import { contas } from '../_dados/contas';
import { solicitacoes } from '../_dados/solicitacoes';

export default async function LayoutDoApp({ children }: { children: ReactNode }) {
  // O menu é cliente — ele lê o caminho atual —, então quem busca é o layout.
  // Buscar aqui é uma vez por sessão de navegação: o layout do grupo não
  // remonta ao trocar de rota.
  const [CARTEIRA, PEDIDOS] = await Promise.all([contas(), solicitacoes()]);

  const nomesDasContas = Object.fromEntries(CARTEIRA.map((c) => [c.id, c.nome]));
  const abertas = PEDIDOS.filter((s) => s.estado === 'pendente').length;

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
