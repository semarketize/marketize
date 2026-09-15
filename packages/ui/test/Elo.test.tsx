import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Elo } from '../src/componentes/Elo';

describe('Elo', () => {
  /**
   * `target="_blank"` sem `rel` entrega à página de destino uma referência a
   * esta aba por `window.opener`, e com ela o poder de trocar o endereço daqui.
   * Num produto que abre link para a Meta e para o Google no meio de um fluxo
   * de conexão de conta, esse é um caminho de phishing que não tem sintoma
   * visível — ninguém percebe que faltava até ser usado.
   */
  it('link que abre em nova aba não entrega esta aba ao destino', () => {
    render(
      <Elo href="https://business.facebook.com" target="_blank">
        Abrir o Gerenciador de Negócios
      </Elo>,
    );

    const link = screen.getByRole('link', { name: 'Abrir o Gerenciador de Negócios' });
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('link comum não ganha rel nenhum', () => {
    render(<Elo href="/aprender">Aprender</Elo>);

    expect(screen.getByRole('link', { name: 'Aprender' })).not.toHaveAttribute('rel');
  });

  it('quem precisa de outro rel continua mandando o seu', () => {
    render(
      <Elo href="https://exemplo.com" target="_blank" rel="nofollow">
        Exemplo
      </Elo>,
    );

    expect(screen.getByRole('link', { name: 'Exemplo' })).toHaveAttribute('rel', 'nofollow');
  });

  /**
   * §4 e WCAG 1.4.1 — dentro de um parágrafo, a cor sozinha não distingue link
   * de texto enfatizado. O sublinhado é o segundo sinal.
   */
  it('o sublinhado é permanente, não só no hover', () => {
    render(<Elo href="/termos">Termos de uso</Elo>);

    expect(screen.getByRole('link', { name: 'Termos de uso' })).toHaveClass('underline');
  });
});
