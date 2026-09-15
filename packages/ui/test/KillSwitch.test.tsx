import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KillSwitch } from '../src/componentes/KillSwitch';

/**
 * O controle mais perigoso do produto, e até aqui o único sem teste nenhum.
 * As três regras que o design system §7 impõe a ele estão cobertas abaixo, uma
 * por vez.
 */
describe('KillSwitch', () => {
  /**
   * Regra 2 — estado por texto, não por cor. Quem não distingue as cores
   * precisa saber se a escrita dos agentes está ligada antes de decidir
   * qualquer coisa (WCAG 1.4.1).
   */
  it('o estado atual chega em texto', () => {
    const { rerender } = render(
      <KillSwitch interrompido={false} alvo="em todas as contas" onAlternar={() => {}} />,
    );
    expect(screen.getByText('Ativa')).toBeInTheDocument();

    rerender(<KillSwitch interrompido alvo="em todas as contas" onAlternar={() => {}} />);
    expect(screen.getByText('Interrompida')).toBeInTheDocument();
  });

  /** Regra 3 — a confirmação nomeia o que exatamente vai parar (§4). */
  it('a confirmação nomeia o alvo', async () => {
    const usuario = userEvent.setup();
    render(<KillSwitch interrompido={false} alvo="em todas as contas" onAlternar={() => {}} />);

    await usuario.click(screen.getByRole('button', { name: 'Interromper escrita' }));

    expect(
      screen.getByRole('alertdialog', {
        name: 'Interromper a escrita dos agentes em todas as contas?',
      }),
    ).toBeInTheDocument();
  });

  /**
   * Regra 1 — o estado atual nunca sai de vista, nem durante a pergunta. Quem
   * abriu a confirmação por engano precisa poder reler onde está antes de
   * responder.
   */
  it('o estado continua legível enquanto a confirmação está aberta', async () => {
    const usuario = userEvent.setup();
    render(<KillSwitch interrompido={false} alvo="em todas as contas" onAlternar={() => {}} />);

    await usuario.click(screen.getByRole('button', { name: 'Interromper escrita' }));

    expect(screen.getByText('Ativa')).toBeInTheDocument();
  });

  it('só alterna depois do sim', async () => {
    const onAlternar = vi.fn();
    const usuario = userEvent.setup();
    render(<KillSwitch interrompido={false} alvo="em todas as contas" onAlternar={onAlternar} />);

    await usuario.click(screen.getByRole('button', { name: 'Interromper escrita' }));
    expect(onAlternar).not.toHaveBeenCalled();

    // O botão que abre e o que confirma usam o mesmo verbo, de propósito (§4,
    // continuidade de verbo) — daí a busca ser feita dentro do diálogo.
    const dialogo = within(screen.getByRole('alertdialog'));
    await usuario.click(dialogo.getByRole('button', { name: 'Interromper escrita' }));
    expect(onAlternar).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('cancelar não mexe em nada', async () => {
    const onAlternar = vi.fn();
    const usuario = userEvent.setup();
    render(<KillSwitch interrompido={false} alvo="em todas as contas" onAlternar={onAlternar} />);

    await usuario.click(screen.getByRole('button', { name: 'Interromper escrita' }));
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onAlternar).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  /**
   * Retomar devolve o produto ao estado normal — não destrói nada, e por isso
   * não usa o botão de perigo. Tratar os dois sentidos como igualmente graves
   * ensina a ignorar o vermelho.
   */
  it('retomar não é tratado como destrutivo', async () => {
    const usuario = userEvent.setup();
    render(<KillSwitch interrompido alvo="em todas as contas" onAlternar={() => {}} />);

    await usuario.click(screen.getByRole('button', { name: 'Retomar escrita' }));

    const confirmar = within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Retomar escrita',
    });
    expect(confirmar).toHaveClass('bg-signal-600');
    expect(confirmar).not.toHaveClass('border-rejeitado');
  });

  /** O alvo muda entre a moldura global e o contexto de uma conta (§4). */
  it('o alvo vem de fora — global ou de uma conta só', async () => {
    const usuario = userEvent.setup();
    render(
      <KillSwitch interrompido={false} alvo="na conta da Padaria Souza" onAlternar={() => {}} />,
    );

    await usuario.click(screen.getByRole('button', { name: 'Interromper escrita' }));

    expect(
      screen.getByRole('alertdialog', {
        name: 'Interromper a escrita dos agentes na conta da Padaria Souza?',
      }),
    ).toBeInTheDocument();
  });
});
