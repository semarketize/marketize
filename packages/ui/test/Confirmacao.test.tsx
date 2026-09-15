import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Confirmacao } from '../src/componentes/Confirmacao';

describe('Confirmacao', () => {
  /**
   * A regra do §4 que este componente existe para impor: a confirmação nomeia
   * o objeto. Enquanto o título era texto livre, "Tem certeza?" continuava
   * escrevível — e as duas implementações que havia no repositório já
   * divergiam entre si.
   */
  it('a pergunta nomeia o objeto', () => {
    render(
      <Confirmacao
        aberto
        acao="Bloquear"
        objeto="a conta da Padaria Souza"
        aoConfirmar={() => {}}
        aoFechar={() => {}}
      />,
    );

    expect(
      screen.getByRole('alertdialog', { name: 'Bloquear a conta da Padaria Souza?' }),
    ).toBeInTheDocument();
  });

  /**
   * `alertdialog` faz o leitor de tela anunciar a consequência junto com a
   * pergunta. Num `dialog` comum ela só chegaria quando o foco passasse por
   * ela — depois da decisão já tomada.
   */
  it('anuncia a consequência junto com a pergunta', () => {
    render(
      <Confirmacao
        aberto
        acao="Interromper"
        objeto="a escrita dos agentes em todas as contas"
        descricao="Nenhum agente altera campanha até alguém retomar."
        aoConfirmar={() => {}}
        aoFechar={() => {}}
      />,
    );

    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription(
      'Nenhum agente altera campanha até alguém retomar.',
    );
  });

  /** §4 — continuidade de verbo: a pergunta e o botão usam a mesma palavra. */
  it('o botão nasce do verbo da pergunta', () => {
    render(
      <Confirmacao
        aberto
        acao="Pausar"
        objeto="a campanha Almoço Executivo"
        aoConfirmar={() => {}}
        aoFechar={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: 'Pausar' })).toBeInTheDocument();
  });

  it('o rótulo do botão pode ser encurtado sem quebrar a pergunta', () => {
    render(
      <Confirmacao
        aberto
        acao="Revogar"
        objeto="o acesso à sua conta de anúncios"
        confirmar="Revogar acesso"
        aoConfirmar={() => {}}
        aoFechar={() => {}}
      />,
    );

    expect(
      screen.getByRole('alertdialog', { name: 'Revogar o acesso à sua conta de anúncios?' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revogar acesso' })).toBeInTheDocument();
  });

  /**
   * §2 — perigo é contornado, nunca preenchido: a destrutiva não pode competir
   * em peso visual com a saída, porque quem está com pressa clica no que pesa
   * mais.
   */
  it('destrutiva é contornada; o que não destrói é primária', () => {
    const { rerender } = render(
      <Confirmacao
        aberto
        acao="Interromper"
        objeto="a escrita dos agentes"
        aoConfirmar={() => {}}
        aoFechar={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Interromper' })).toHaveClass('border-rejeitado');

    rerender(
      <Confirmacao
        aberto
        acao="Retomar"
        objeto="a escrita dos agentes"
        destrutiva={false}
        aoConfirmar={() => {}}
        aoFechar={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Retomar' })).toHaveClass('bg-signal-600');
  });

  it('confirmar e cancelar chegam a quem chama', async () => {
    const aoConfirmar = vi.fn();
    const aoFechar = vi.fn();
    const usuario = userEvent.setup();
    render(
      <Confirmacao
        aberto
        acao="Bloquear"
        objeto="a conta da Padaria Souza"
        aoConfirmar={aoConfirmar}
        aoFechar={aoFechar}
      />,
    );

    await usuario.click(screen.getByRole('button', { name: 'Bloquear' }));
    expect(aoConfirmar).toHaveBeenCalledOnce();

    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(aoFechar).toHaveBeenCalledOnce();
  });

  /**
   * Enquanto a ação corre, cancelar sai de cena: o pedido já foi enviado, e
   * oferecer uma saída que não desfaz nada mente sobre o que ainda dá para
   * evitar.
   */
  it('em curso, a ação se anuncia ocupada e a saída não aceita clique', () => {
    render(
      <Confirmacao
        aberto
        acao="Bloquear"
        objeto="a conta da Padaria Souza"
        carregando
        aoConfirmar={() => {}}
        aoFechar={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: 'Bloquear' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  });

  /** O erro pousa dentro do diálogo, sem fechar o que a pessoa estava decidindo. */
  it('aceita detalhe ou erro sem fechar', () => {
    render(
      <Confirmacao
        aberto
        acao="Bloquear"
        objeto="a conta da Padaria Souza"
        aoConfirmar={() => {}}
        aoFechar={() => {}}
      >
        <p>A conta tem 2 campanhas ativas.</p>
      </Confirmacao>,
    );

    expect(screen.getByText('A conta tem 2 campanhas ativas.')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
