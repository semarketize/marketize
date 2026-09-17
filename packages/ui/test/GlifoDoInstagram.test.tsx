import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GlifoDoInstagram } from '../src/componentes/GlifoDoInstagram';
import { Icone } from '../src/componentes/Icone';
import { icone } from '../src/tokens';

describe('GlifoDoInstagram', () => {
  /**
   * O motivo de existir: o traçado precisa ser o glifo de verdade, não um
   * placeholder. Checar a forma — um quadrado, a lente, o ponto do flash — em
   * vez do `d` de cada path, porque o `d` exato é implementação; o que este
   * ícone promete é a composição das três peças.
   */
  it('desenha as três peças do glifo — quadrado, lente, ponto do flash', () => {
    const { container } = render(<GlifoDoInstagram />);

    expect(container.querySelector('rect')).toBeInTheDocument();
    expect(container.querySelectorAll('path')).toHaveLength(1);
    expect(container.querySelector('line')).toBeInTheDocument();
  });

  it('sem props, sai com os mesmos padrões de um ícone do Lucide', () => {
    const { container } = render(<GlifoDoInstagram />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('width', '24');
    expect(svg).toHaveAttribute('height', '24');
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg).toHaveAttribute('fill', 'none');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
  });

  /**
   * A prova que importa: o mesmo teste que `Icone.test.tsx` roda contra um
   * ícone real do Lucide, repetido aqui. `Icone.tsx` invoca `de` como
   * `LucideIcon` sem saber a origem — se este componente não se comportasse
   * como qualquer outro glifo do conjunto, seria aqui que apareceria, não no
   * typecheck.
   */
  describe('atravessa o envelope Icone como qualquer glifo do Lucide', () => {
    it('é invisível ao leitor de tela por padrão', () => {
      const { container } = render(
        <span>
          <Icone de={GlifoDoInstagram} />
          Gerenciagram
        </span>,
      );

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    });

    it('é anunciado uma vez quando carrega a informação sozinho', () => {
      render(<Icone de={GlifoDoInstagram} rotulo="Gerenciagram" />);

      expect(screen.getByRole('img', { name: 'Gerenciagram' })).toBeInTheDocument();
    });

    it('recebe o tamanho do token, convertido para número', () => {
      const { container } = render(<Icone de={GlifoDoInstagram} tamanho="menu" />);
      const svg = container.querySelector('svg');

      const esperado = String(parseFloat(icone.escala.menu));
      expect(svg).toHaveAttribute('width', esperado);
      expect(svg).toHaveAttribute('height', esperado);
    });

    it('usa o traço do token, não o padrão de 2 do Lucide', () => {
      const { container } = render(<Icone de={GlifoDoInstagram} />);

      expect(container.querySelector('svg')).toHaveAttribute('stroke-width', '1.5');
    });
  });
});
