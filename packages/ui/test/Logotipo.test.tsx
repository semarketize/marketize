/**
 * A marca é o único ativo do produto que vem de fora do código. Trocar o
 * arquivo por um de proporção diferente deformaria o logotipo em toda a
 * interface de uma vez, sem erro nenhum.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Logotipo, Marca } from '../src/componentes/Logotipo';

describe('Logotipo', () => {
  it('tem nome acessível — é o nome do produto, não um enfeite', () => {
    render(<Logotipo />);

    expect(screen.getByRole('img', { name: 'Marketize' })).toBeInTheDocument();
  });

  it('a largura acompanha a altura pedida, preservando a proporção', () => {
    const { rerender } = render(<Logotipo altura={20} />);
    const vinte = screen.getByRole('img', { name: 'Marketize' });
    const proporcao = Number(vinte.getAttribute('width')) / Number(vinte.getAttribute('height'));

    rerender(<Logotipo altura={40} />);
    const quarenta = screen.getByRole('img', { name: 'Marketize' });

    expect(Number(quarenta.getAttribute('height'))).toBe(40);
    expect(Number(quarenta.getAttribute('width')) / 40).toBeCloseTo(proporcao, 1);
  });

  it('o símbolo sozinho é decorativo — quem lê tela não ouve "Marketize" duas vezes', () => {
    render(
      <>
        <Logotipo />
        <Marca />
      </>,
    );

    // Só uma imagem tem nome acessível, mesmo com as duas na tela.
    expect(screen.getAllByRole('img', { name: 'Marketize' })).toHaveLength(1);
  });
});
