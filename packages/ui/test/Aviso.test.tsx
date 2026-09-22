import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProvedorDeAvisos, useAvisos, type Aviso } from '../src/componentes/Aviso';

function Disparador({ aviso, rotulo = 'Disparar' }: { aviso: Omit<Aviso, 'id'>; rotulo?: string }) {
  const avisar = useAvisos();
  return (
    <button type="button" onClick={() => avisar(aviso)}>
      {rotulo}
    </button>
  );
}

function montar(filhos: React.ReactNode) {
  return render(<ProvedorDeAvisos>{filhos}</ProvedorDeAvisos>);
}

describe('Aviso', () => {
  it('o aviso disparado aparece e é anunciado sem interromper', async () => {
    const usuario = userEvent.setup();
    montar(<Disparador aviso={{ tom: 'sucesso', mensagem: 'Campanha pausada' }} />);

    await usuario.click(screen.getByRole('button', { name: 'Disparar' }));

    const caixa = screen.getByRole('status');
    expect(caixa).toHaveTextContent('Campanha pausada');
    // `polite` e não `assertive`: desfecho de ação não interrompe a leitura
    // em curso de quem usa leitor de tela.
    expect(caixa).toHaveAttribute('aria-live', 'polite');
  });

  /**
   * §1.9 — botão só-ícone leva rótulo, e o rótulo nomeia **o quê** ele fecha.
   * "Fechar" sozinho, numa pilha de três avisos, não diz qual sai.
   */
  it('o botão de dispensar nomeia o aviso que fecha', async () => {
    const usuario = userEvent.setup();
    montar(<Disparador aviso={{ tom: 'sucesso', mensagem: 'Verba ajustada' }} />);

    await usuario.click(screen.getByRole('button', { name: 'Disparar' }));

    const fechar = screen.getByRole('button', { name: 'Dispensar: Verba ajustada' });
    await usuario.click(fechar);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('a ação do aviso é acionada e o aviso sai junto', async () => {
    const desfazer = vi.fn();
    const usuario = userEvent.setup();
    montar(
      <Disparador
        aviso={{
          tom: 'sucesso',
          mensagem: 'Criativo trocado',
          acao: { rotulo: 'Desfazer', aoAcionar: desfazer },
        }}
      />,
    );

    await usuario.click(screen.getByRole('button', { name: 'Disparar' }));
    await usuario.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(desfazer).toHaveBeenCalledOnce();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  /**
   * O teto de três é o §3 aplicado: acima disso a pilha vira parede, e um
   * aviso empurrado para fora antes de ser lido não informou nada.
   */
  it('acima de três, o mais antigo sai', async () => {
    const usuario = userEvent.setup();
    montar(
      <>
        <Disparador aviso={{ tom: 'sucesso', mensagem: 'Primeiro' }} rotulo="A" />
        <Disparador aviso={{ tom: 'sucesso', mensagem: 'Segundo' }} rotulo="B" />
        <Disparador aviso={{ tom: 'sucesso', mensagem: 'Terceiro' }} rotulo="C" />
        <Disparador aviso={{ tom: 'sucesso', mensagem: 'Quarto' }} rotulo="D" />
      </>,
    );

    for (const rotulo of ['A', 'B', 'C', 'D']) {
      await usuario.click(screen.getByRole('button', { name: rotulo }));
    }

    expect(screen.getAllByRole('status')).toHaveLength(3);
    expect(screen.queryByText('Primeiro')).not.toBeInTheDocument();
    expect(screen.getByText('Quarto')).toBeInTheDocument();
  });

  it('sem provedor, falha alto em vez de sumir em silêncio', () => {
    // Um toast que silenciosamente não aparece é um desfecho que a pessoa
    // nunca recebe — defeito que só apareceria em revisão manual.
    const silenciar = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() =>
      render(<Disparador aviso={{ tom: 'sucesso', mensagem: 'Qualquer coisa' }} />),
    ).toThrow(/ProvedorDeAvisos/);

    silenciar.mockRestore();
  });

  /**
   * `fireEvent` e não `userEvent` aqui: o `userEvent` agenda os próprios
   * atrasos internos, e com `vi.useFakeTimers()` os dois relógios disputam —
   * o clique fica esperando um tempo que só avança quando o teste manda, e o
   * teste espera o clique. `fireEvent` é síncrono e não entra nessa disputa.
   */
  describe('a contagem de saída', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('o aviso some sozinho quando o tempo acaba', () => {
      montar(<Disparador aviso={{ tom: 'sucesso', mensagem: 'Some sozinho', duracao: 1000 }} />);

      fireEvent.click(screen.getByRole('button', { name: 'Disparar' }));
      expect(screen.getByRole('status')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1200);
      });

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    /**
     * Um aviso que some enquanto a pessoa move o mouse até o botão "Desfazer"
     * é uma promessa quebrada — e é o defeito clássico de toast com ação.
     */
    it('o ponteiro em cima segura o aviso na tela', () => {
      montar(<Disparador aviso={{ tom: 'sucesso', mensagem: 'Fica', duracao: 1000 }} />);

      fireEvent.click(screen.getByRole('button', { name: 'Disparar' }));
      fireEvent.mouseEnter(screen.getByRole('status'));

      act(() => {
        vi.advanceTimersByTime(5000);
      });

      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('tirar o ponteiro devolve a contagem', () => {
      montar(<Disparador aviso={{ tom: 'sucesso', mensagem: 'Volta a contar', duracao: 1000 }} />);

      fireEvent.click(screen.getByRole('button', { name: 'Disparar' }));
      const caixa = screen.getByRole('status');

      fireEvent.mouseEnter(caixa);
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByRole('status')).toBeInTheDocument();

      fireEvent.mouseLeave(caixa);
      act(() => {
        vi.advanceTimersByTime(1200);
      });
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
  });
});
