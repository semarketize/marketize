import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Caixa } from '../src/componentes/Caixa';

/**
 * O que estes testes protegem é a decisão de usar o controle nativo escondido
 * em vez de uma `<div>` com `role="checkbox"`: o papel, o estado, o espaço
 * para alternar e o vínculo com a descrição vêm todos de graça daí — e todos
 * somem junto no dia em que alguém trocar por uma div "porque estiliza
 * melhor".
 */
describe('Caixa', () => {
  it('é uma caixa de verdade, nomeada pelo rótulo', () => {
    render(<Caixa rotulo="Alcance" marcado={false} aoMarcar={vi.fn()} />);

    expect(screen.getByRole('checkbox', { name: 'Alcance' })).toBeInTheDocument();
  });

  it('marcada anuncia marcada', () => {
    render(<Caixa rotulo="Alcance" marcado aoMarcar={vi.fn()} />);

    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('clicar no rótulo alterna — o alvo é a linha inteira, não o quadradinho', async () => {
    const aoMarcar = vi.fn();
    render(<Caixa rotulo="Alcance" marcado={false} aoMarcar={aoMarcar} />);

    await userEvent.click(screen.getByText('Alcance'));

    expect(aoMarcar).toHaveBeenCalledWith(true);
  });

  /**
   * O espaço é o gesto de teclado da caixa nativa. Reimplementado à mão ele
   * costuma ficar de fora — e sem ele o controle é inacessível por teclado
   * mesmo tendo o papel certo.
   */
  it('o espaço alterna', async () => {
    const aoMarcar = vi.fn();
    render(<Caixa rotulo="Alcance" marcado aoMarcar={aoMarcar} />);

    await userEvent.tab();
    await userEvent.keyboard(' ');

    expect(aoMarcar).toHaveBeenCalledWith(false);
  });

  it('desabilitada não alterna e sai da ordem de tabulação', async () => {
    const aoMarcar = vi.fn();
    render(<Caixa rotulo="Campanha" marcado desabilitado aoMarcar={aoMarcar} />);

    const caixa = screen.getByRole('checkbox');
    expect(caixa).toBeDisabled();

    await userEvent.click(screen.getByText('Campanha'));
    expect(aoMarcar).not.toHaveBeenCalled();
  });

  /**
   * O `sr-only` é o ponto inteiro do arranjo: escondido dos olhos, presente
   * para o leitor de tela e para o teclado. `display: none` ou `hidden`
   * tirariam o controle da árvore de acessibilidade, e aí nada acima disto
   * valeria.
   */
  it('o controle continua na árvore de acessibilidade, só escondido dos olhos', () => {
    render(<Caixa rotulo="Alcance" marcado={false} aoMarcar={vi.fn()} />);

    const caixa = screen.getByRole('checkbox');
    expect(caixa).toHaveClass('sr-only');
    expect(caixa).not.toHaveAttribute('hidden');
  });

  it('a descrição é vinculada, não só posicionada embaixo', () => {
    render(
      <Caixa
        rotulo="Alcance"
        descricao="Quantas pessoas viram"
        marcado={false}
        aoMarcar={vi.fn()}
      />,
    );

    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription('Quantas pessoas viram');
  });
});
