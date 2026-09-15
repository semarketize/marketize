import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Selo } from '../src/componentes/Selo';

describe('Selo', () => {
  /**
   * §1.3 e WCAG 1.4.1 — "sempre ponto de 6px mais texto, nunca cor sozinha".
   * O estado da campanha decide se a pessoa aumenta a verba; se ele chegar só
   * por cor, quem tem daltonismo vermelho-verde lê "aprovado" onde está
   * "rejeitado".
   */
  it('o estado chega em texto, não só em cor', () => {
    render(<Selo tom="rejeitado">Rejeitado</Selo>);

    expect(screen.getByText('Rejeitado')).toBeInTheDocument();
  });

  it('o ponto é decorativo — ele acompanha o texto, não o substitui', () => {
    const { container } = render(<Selo tom="aprovado">Aprovado</Selo>);
    const ponto = container.querySelector('[aria-hidden]');

    expect(ponto).toBeInTheDocument();
    expect(container.textContent).toBe('Aprovado');
  });

  it('cada tom mantém o texto que recebeu', () => {
    const tons = [
      ['pendente', 'Aguardando aprovação'],
      ['aprovado', 'Aprovado'],
      ['rejeitado', 'Rejeitado'],
      ['automatico', 'Executado automaticamente'],
      ['neutro', 'Rascunho'],
    ] as const;

    for (const [tom, texto] of tons) {
      const { unmount } = render(<Selo tom={tom}>{texto}</Selo>);
      expect(screen.getByText(texto)).toBeInTheDocument();
      unmount();
    }
  });
});
