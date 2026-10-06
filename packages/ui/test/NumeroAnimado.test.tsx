import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NumeroAnimado } from '../src/componentes/NumeroAnimado';

describe('NumeroAnimado', () => {
  /**
   * O valor final está no DOM desde o primeiro quadro. Quem não vê movimento
   * — leitor de tela, `prefers-reduced-motion`, ou quem só olhou rápido —
   * recebe a informação, não a ausência dela.
   */
  it('o valor final é o nome acessível, desde o início', () => {
    render(<NumeroAnimado valor={373.1} formato="dinheiro" />);

    expect(screen.getByLabelText('R$ 373,10')).toBeInTheDocument();
  });

  /**
   * A contagem é decoração para quem usa leitor de tela: sem esconder, cada
   * quadro vira um anúncio, e a pessoa ouve a animação em vez do número.
   */
  it('o texto que anima fica escondido de leitor de tela', () => {
    const { container } = render(<NumeroAnimado valor={86} formato="inteiro" />);

    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  /**
   * Quem pediu menos movimento recebe o valor pronto. O teste força a
   * preferência porque jsdom responde `false` por padrão — e um teste que
   * aceita o padrão não prova que a condição é lida.
   */
  it('com prefers-reduced-motion, nada anima', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    );

    const { rerender } = render(<NumeroAnimado valor={0} formato="inteiro" />);
    rerender(<NumeroAnimado valor={500} formato="inteiro" />);

    // Sem quadros intermediários: o texto visível já é o alvo.
    expect(screen.getByLabelText('500').textContent).toBe('500');

    vi.unstubAllGlobals();
  });
});
