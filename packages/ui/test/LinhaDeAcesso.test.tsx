import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LinhaDeAcesso, ListaDeAcessos } from '../src/componentes/LinhaDeAcesso';
import type { ComponenteDeLink } from '../src/componentes/menu-tipos';
import { Aprender } from '../src/icones';

const Link: ComponenteDeLink = ({ href, children, ...resto }) => (
  <a href={href} {...resto}>
    {children}
  </a>
);

describe('LinhaDeAcesso', () => {
  it('é um link, e o nome é o rótulo', () => {
    render(<LinhaDeAcesso rotulo="Cobranças" href="/cobrancas" icone={Aprender} Link={Link} />);

    expect(screen.getByRole('link', { name: 'Cobranças' })).toHaveAttribute('href', '/cobrancas');
  });

  /**
   * A seta de avançar é decoração: ela repete o que o link já diz. Com nome
   * acessível, o leitor de tela anunciaria "Cobranças, avançar" em cada uma
   * das quatro linhas.
   */
  it('a seta não entra no nome acessível', () => {
    render(<LinhaDeAcesso rotulo="Aprender" href="/aprender" icone={Aprender} Link={Link} />);

    expect(screen.getByRole('link', { name: 'Aprender' })).toBeInTheDocument();
  });

  /**
   * A lista nomeia o grupo: sem isto, quem navega por regiões encontra quatro
   * links soltos sem saber do que são.
   */
  it('a lista carrega o nome do grupo', () => {
    render(
      <ListaDeAcessos rotulo="Sua conta">
        <li>
          <LinhaDeAcesso rotulo="Cobranças" href="/cobrancas" icone={Aprender} Link={Link} />
        </li>
      </ListaDeAcessos>,
    );

    expect(screen.getByRole('list', { name: 'Sua conta' })).toBeInTheDocument();
  });
});
