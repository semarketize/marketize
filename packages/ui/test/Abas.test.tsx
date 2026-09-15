import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Abas, type Aba } from '../src/componentes/Abas';

const ABAS: Aba[] = [
  { id: 'desempenho', rotulo: 'Desempenho' },
  { id: 'atividade', rotulo: 'O que o agente fez', contador: 1 },
  { id: 'criativo', rotulo: 'Criativo' },
];

function montar(ativa = 'desempenho', aoTrocar = vi.fn()) {
  render(
    <Abas rotulo="Detalhes" abas={ABAS} ativa={ativa} aoTrocar={aoTrocar}>
      <p>Painel de {ativa}</p>
    </Abas>,
  );
  return aoTrocar;
}

describe('Abas', () => {
  it('expõe o padrão de abas do ARIA', () => {
    montar();

    expect(screen.getByRole('tablist', { name: 'Detalhes' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Desempenho' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });

  /**
   * Só a aba ativa fica na ordem de tabulação. Sem isso, uma tela de seis abas
   * obriga quem usa teclado a passar por todas para chegar ao conteúdo.
   */
  it('só a aba ativa recebe Tab; as setas movem entre elas', async () => {
    const aoTrocar = montar();

    expect(screen.getByRole('tab', { name: 'Desempenho' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: /O que o agente fez/ })).toHaveAttribute(
      'tabindex',
      '-1',
    );

    const usuario = userEvent.setup();
    await usuario.tab();
    await usuario.keyboard('{ArrowRight}');

    expect(aoTrocar).toHaveBeenCalledExactlyOnceWith('atividade');
  });

  it('Home e End saltam para as pontas', async () => {
    const aoTrocar = vi.fn();
    montar('atividade', aoTrocar);
    const usuario = userEvent.setup();

    await usuario.tab();
    await usuario.keyboard('{End}');
    expect(aoTrocar).toHaveBeenCalledWith('criativo');

    await usuario.keyboard('{Home}');
    expect(aoTrocar).toHaveBeenCalledWith('desempenho');
  });

  it('a seta circula em vez de parar na ponta', async () => {
    const aoTrocar = vi.fn();
    montar('criativo', aoTrocar);
    const usuario = userEvent.setup();

    await usuario.tab();
    await usuario.keyboard('{ArrowRight}');

    expect(aoTrocar).toHaveBeenCalledExactlyOnceWith('desempenho');
  });

  it('o contador entra no nome acessível da aba', () => {
    montar();

    expect(screen.getByRole('tab', { name: 'O que o agente fez 1' })).toBeInTheDocument();
  });

  /** O painel precisa receber foco: ele pode não ter nada focável dentro. */
  it('o painel é alcançável pelo teclado', () => {
    montar();

    expect(screen.getByRole('tabpanel')).toHaveAttribute('tabindex', '0');
  });
});
