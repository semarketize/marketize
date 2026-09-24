import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { SeletorDeColunas } from '../src/componentes/SeletorDeColunas';
import type { ColunaDeTabela } from '../src/componentes/Tabela';

type Linha = { id: string };

const COLUNAS: Array<ColunaDeTabela<Linha>> = [
  { chave: 'campanha', rotulo: 'Campanha', fixa: true, celula: () => null },
  { chave: 'gasto', rotulo: 'Gasto', celula: () => null },
  { chave: 'alcance', rotulo: 'Alcance', celula: () => null },
  { chave: 'cliques', rotulo: 'Cliques', celula: () => null },
];

const PADRAO = ['campanha', 'gasto'];

describe('SeletorDeColunas', () => {
  it('fechado, o gatilho diz quantas estão ocultas', () => {
    render(<SeletorDeColunas colunas={COLUNAS} visiveis={PADRAO} aoMudar={vi.fn()} />);

    // Pelo nome acessível, não pelo texto visível: o "2 oculta(s)" da tela é
    // `aria-hidden` justamente porque "2" solto ao lado de "Colunas" seria
    // lido como "duas colunas".
    expect(screen.getByRole('button', { name: /2 colunas ocultas/ })).toBeInTheDocument();
  });

  it('sem nada oculto, o gatilho não carrega contador', () => {
    render(
      <SeletorDeColunas
        colunas={COLUNAS}
        visiveis={['campanha', 'gasto', 'alcance', 'cliques']}
        aoMudar={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Colunas' })).toBeInTheDocument();
  });

  /**
   * A coluna travada aparece marcada e desabilitada. Se um dia ela sumir da
   * lista, quem procurar "Campanha" para desmarcá-la vai procurar o que não
   * existe, em vez de ler "esta não sai".
   */
  it('a coluna fixa aparece na lista, marcada e travada', async () => {
    render(<SeletorDeColunas colunas={COLUNAS} visiveis={PADRAO} aoMudar={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /Colunas/ }));

    const fixa = screen.getByRole('checkbox', { name: 'Campanha' });
    expect(fixa).toBeChecked();
    expect(fixa).toBeDisabled();
  });

  it('marcar devolve a chave nova junto das que já estavam', async () => {
    const aoMudar = vi.fn();
    render(<SeletorDeColunas colunas={COLUNAS} visiveis={PADRAO} aoMudar={aoMudar} />);

    await userEvent.click(screen.getByRole('button', { name: /Colunas/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Alcance' }));

    expect(aoMudar).toHaveBeenCalledWith(['campanha', 'gasto', 'alcance']);
  });

  it('desmarcar tira só a dela', async () => {
    const aoMudar = vi.fn();
    render(
      <SeletorDeColunas
        colunas={COLUNAS}
        visiveis={['campanha', 'gasto', 'alcance']}
        aoMudar={aoMudar}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /Colunas/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Gasto' }));

    expect(aoMudar).toHaveBeenCalledWith(['campanha', 'alcance']);
  });

  /**
   * O teste que justifica reconstruir a lista a partir da ordem das colunas
   * em vez de empurrar no fim do array.
   *
   * Sem isso, desmarcar "Gasto" e remarcar depois o jogaria para o fim, e a
   * tabela trocaria a ordem das colunas sem ninguém ter pedido — o tipo de
   * movimento que faz a pessoa achar que clicou na coisa errada.
   */
  it('remarcar devolve a coluna à posição dela, não ao fim', async () => {
    render(<Controlado />);

    await userEvent.click(screen.getByRole('button', { name: /Colunas/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Gasto' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Gasto' }));

    expect(screen.getByTestId('ordem')).toHaveTextContent('campanha,gasto,alcance');
  });

  it('restaurar volta ao padrão de uma vez', async () => {
    const aoMudar = vi.fn();
    render(
      <SeletorDeColunas
        colunas={COLUNAS}
        visiveis={['campanha']}
        aoMudar={aoMudar}
        padrao={PADRAO}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /Colunas/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Restaurar o padrão' }));

    expect(aoMudar).toHaveBeenCalledWith(PADRAO);
  });

  it('sem padrão declarado, não oferece restaurar', async () => {
    render(<SeletorDeColunas colunas={COLUNAS} visiveis={PADRAO} aoMudar={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /Colunas/ }));

    expect(screen.queryByRole('button', { name: 'Restaurar o padrão' })).not.toBeInTheDocument();
  });
});

function Controlado() {
  const [visiveis, setVisiveis] = useState(['campanha', 'gasto', 'alcance']);

  return (
    <>
      <SeletorDeColunas colunas={COLUNAS} visiveis={visiveis} aoMudar={setVisiveis} />
      <span data-testid="ordem">{visiveis.join(',')}</span>
    </>
  );
}
