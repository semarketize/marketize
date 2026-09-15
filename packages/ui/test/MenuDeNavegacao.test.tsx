import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ItemLink } from '../src/componentes/MenuDeNavegacao';
import { Fila } from '../src/icones';
import type { ComponenteDeLink } from '../src/componentes/menu-tipos';

/** O Link do framework entra por injeção; aqui basta uma âncora. */
const Link: ComponenteDeLink = ({ href, children, ...resto }) => (
  <a href={href} {...resto}>
    {children}
  </a>
);

describe('ItemLink', () => {
  /** §1.9 — o ícone acompanha o rótulo. Anunciá-lo diria "Fila" duas vezes. */
  it('o ícone do menu é decorativo', () => {
    render(
      <ItemLink
        item={{ rotulo: 'Fila', href: '/', icone: Fila }}
        ativo={false}
        escura
        Link={Link}
      />,
    );

    expect(screen.getByRole('link')).toHaveAccessibleName('Fila');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('funciona sem ícone — um item desalinhado é melhor que um item ambíguo', () => {
    render(<ItemLink item={{ rotulo: 'Fila', href: '/' }} ativo={false} escura Link={Link} />);

    expect(screen.getByRole('link', { name: 'Fila' })).toBeInTheDocument();
  });

  /**
   * "Fila 3" é claro para quem enxerga a posição do número e ambíguo para quem
   * ouve: pode ser três pendências ou o terceiro item do menu.
   */
  it('o contador diz de que o número é', () => {
    render(
      <ItemLink
        item={{ rotulo: 'Fila', href: '/', icone: Fila, contador: 3 }}
        ativo={false}
        escura
        Link={Link}
      />,
    );

    expect(screen.getByRole('link')).toHaveAccessibleName('Fila 3 itens pendentes em Fila');
  });

  it('singular quando é um só', () => {
    render(
      <ItemLink
        item={{ rotulo: 'Fila', href: '/', contador: 1 }}
        ativo={false}
        escura
        Link={Link}
      />,
    );

    expect(screen.getByRole('link')).toHaveAccessibleName('Fila 1 item pendente em Fila');
  });

  /**
   * Zero não é notícia. Um contador zerado treina o olho a ignorar contadores
   * justamente onde eles importam.
   */
  it('não mostra contador zerado', () => {
    render(
      <ItemLink
        item={{ rotulo: 'Fila', href: '/', contador: 0 }}
        ativo={false}
        escura
        Link={Link}
      />,
    );

    expect(screen.getByRole('link')).toHaveAccessibleName('Fila');
  });

  it('abrevia acima de 99 sem mentir para o leitor de tela', () => {
    render(
      <ItemLink
        item={{ rotulo: 'Fila', href: '/', contador: 128 }}
        ativo={false}
        escura
        Link={Link}
      />,
    );

    expect(screen.getByText('99+')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAccessibleName('Fila 128 itens pendentes em Fila');
  });
});
