import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Icone } from '../src/componentes/Icone';
import { Campanhas } from '../src/icones';
import { icone } from '../src/tokens';

describe('Icone', () => {
  /**
   * §1.9 — o ícone repete em forma o que o rótulo ao lado já diz. Anunciá-lo
   * faria o leitor de tela dizer "Campanhas" duas vezes seguidas, que é ruído
   * exatamente para quem depende dele.
   */
  it('é invisível ao leitor de tela por padrão', () => {
    const { container } = render(
      <span>
        <Icone de={Campanhas} />
        Campanhas
      </span>,
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('é anunciado uma vez quando carrega a informação sozinho', () => {
    render(<Icone de={Campanhas} rotulo="Campanhas" />);

    expect(screen.getByRole('img', { name: 'Campanhas' })).toBeInTheDocument();
  });

  /**
   * O Lucide escreve `width`/`height` como atributo, e atributo de SVG ignora
   * unidade: passar `'20px'` produz um ícone sem tamanho, que herda o do
   * contêiner e some. O teste prende a conversão.
   */
  it('converte o token para número — atributo de SVG não lê unidade', () => {
    const { container } = render(<Icone de={Campanhas} tamanho="menu" />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('width', '20');
    expect(svg).toHaveAttribute('height', '20');
    expect(icone.escala.menu).toBe('20px');
  });

  it('usa o traço do token, não o padrão do Lucide', () => {
    const { container } = render(<Icone de={Campanhas} />);

    expect(container.querySelector('svg')).toHaveAttribute('stroke-width', '1.5');
  });
});
