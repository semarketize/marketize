import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Miniatura } from '../src/componentes/Miniatura';

describe('Miniatura', () => {
  it('a imagem tem texto alternativo e carrega preguiçosamente', () => {
    render(<Miniatura src="/criativo.jpg" alt="Fachada da padaria ao amanhecer" />);

    const imagem = screen.getByRole('img', { name: 'Fachada da padaria ao amanhecer' });
    expect(imagem).toHaveAttribute('loading', 'lazy');
  });

  /**
   * §4, "nada pisca, nada salta de posição". A caixa precisa existir com a
   * proporção final **antes** de a imagem chegar — é o que impede a grade de
   * criativos de empurrar a página a cada decodificação.
   */
  it('a caixa já tem a proporção final antes de a imagem chegar', () => {
    const { container } = render(<Miniatura proporcao="retrato" />);

    expect(container.firstElementChild).toHaveClass('aspect-retrato');
  });

  it('reserva o mesmo espaço enquanto carrega', () => {
    const { container } = render(
      <Miniatura src="/criativo.jpg" alt="Fachada" proporcao="paisagem" carregando />,
    );

    expect(container.firstElementChild).toHaveClass('aspect-paisagem');
    // Enquanto carrega, não há imagem para anunciar — só a superfície de espera.
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  /**
   * Caixa sem imagem não é imagem: anunciá-la faria o leitor de tela relatar
   * uma figura que não existe. O rótulo da mídia mora fora da caixa.
   */
  it('a caixa vazia não se anuncia como imagem', () => {
    render(<Miniatura />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  /**
   * O `min(..., 100%)` da utilidade `grade-de-cartoes` protege a grade, mas a
   * miniatura também precisa se conter sozinha: ela aparece fora de grade, em
   * lista e em cartão isolado, no piso de suporte de 360px.
   */
  it('nunca ultrapassa o contêiner', () => {
    const { container } = render(<Miniatura />);

    expect(container.firstElementChild).toHaveClass('max-w-full');
  });
});
