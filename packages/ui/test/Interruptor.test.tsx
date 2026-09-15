import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Interruptor } from '../src/componentes/Interruptor';

describe('Interruptor', () => {
  /**
   * `switch` e não `checkbox`: o leitor de tela anuncia "ativado" em vez de
   * "marcado". A diferença é entre "isto está ligado agora" e "isto será
   * enviado quando eu salvar" — e este é o controle que decide se um agente
   * altera a campanha de alguém sozinho (ADR-0006).
   */
  it('é um switch, com o estado no papel e não só no visual', () => {
    render(<Interruptor rotulo="Criar campanha automaticamente" ligado aoAlternar={() => {}} />);

    const controle = screen.getByRole('switch', { name: 'Criar campanha automaticamente' });
    expect(controle).toHaveAttribute('aria-checked', 'true');
  });

  it('o estado também chega em texto', () => {
    const { rerender } = render(
      <Interruptor rotulo="Autonomia" ligado={false} aoAlternar={() => {}} />,
    );
    expect(screen.getByText('Desativado')).toBeInTheDocument();

    rerender(<Interruptor rotulo="Autonomia" ligado aoAlternar={() => {}} />);
    expect(screen.getByText('Ativado')).toBeInTheDocument();
  });

  it('a descrição entra no nome acessível do controle', () => {
    render(
      <Interruptor
        rotulo="Criar campanha automaticamente"
        descricao="Até 20% da verba por campanha."
        ligado={false}
        aoAlternar={() => {}}
      />,
    );

    expect(screen.getByRole('switch')).toHaveAccessibleDescription(
      'Até 20% da verba por campanha.',
    );
  });

  it('alterna por teclado e informa o próximo estado, não o atual', async () => {
    const aoAlternar = vi.fn();
    const usuario = userEvent.setup();
    render(<Interruptor rotulo="Autonomia" ligado={false} aoAlternar={aoAlternar} />);

    await usuario.tab();
    await usuario.keyboard(' ');

    expect(aoAlternar).toHaveBeenCalledExactlyOnceWith(true);
  });

  /**
   * Controlado de propósito: quem chama decide o que mostrar enquanto a
   * mudança não confirmou. Um interruptor que se move sozinho antes da
   * resposta mente sobre o estado do agente.
   */
  it('não se move sozinho — o estado vem de fora', async () => {
    const usuario = userEvent.setup();
    render(<Interruptor rotulo="Autonomia" ligado={false} aoAlternar={() => {}} />);

    await usuario.click(screen.getByRole('switch'));

    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  });

  it('desabilitado não dispara', async () => {
    const aoAlternar = vi.fn();
    const usuario = userEvent.setup();
    render(<Interruptor rotulo="Autonomia" ligado={false} aoAlternar={aoAlternar} desabilitado />);

    await usuario.click(screen.getByRole('switch'));

    expect(aoAlternar).not.toHaveBeenCalled();
  });
});
