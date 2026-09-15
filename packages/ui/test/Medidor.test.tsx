import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Medidor } from '../src/componentes/Medidor';

describe('Medidor', () => {
  it('expõe o progresso como barra nomeada, com valor e limites', () => {
    render(<Medidor rotulo="Contexto do negócio" de={3} ate={4} />);

    const barra = screen.getByRole('progressbar', { name: 'Contexto do negócio' });
    expect(barra).toHaveAttribute('aria-valuenow', '3');
    expect(barra).toHaveAttribute('aria-valuemin', '0');
    expect(barra).toHaveAttribute('aria-valuemax', '4');
  });

  /**
   * "3 de 4" diz mais que "75%" para quem está preenchendo um questionário —
   * conta passos, não porcentagem. O texto vai para o `aria-valuetext` porque
   * senão o leitor de tela lê a porcentagem calculada.
   */
  it('anuncia o progresso em passos, não em porcentagem', () => {
    render(<Medidor rotulo="Onboarding" de={1} ate={4} />);

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '1 de 4');
    expect(screen.getByText('1 de 4')).toBeInTheDocument();
  });

  it('aceita uma descrição própria quando o domínio pede outra forma', () => {
    render(<Medidor rotulo="Módulo 2" de={2} ate={5} descricao="2 aulas de 5" />);

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '2 aulas de 5');
  });

  /**
   * O ADR-0007 §2 concede progresso na largada, então o valor vem de fora e
   * pode chegar torto. Estourar o limite produziria uma barra passando da
   * caixa; negativo, uma barra invertida.
   */
  it('não deixa o valor sair dos limites', () => {
    const { rerender } = render(<Medidor rotulo="Contexto" de={9} ate={4} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4');

    rerender(<Medidor rotulo="Contexto" de={-2} ate={4} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('não divide por zero quando o total ainda não é conhecido', () => {
    render(<Medidor rotulo="Aulas" de={0} ate={0} />);

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});
