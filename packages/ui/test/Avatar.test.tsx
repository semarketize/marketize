import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Avatar, iniciaisDe } from '../src/componentes/Avatar';

describe('iniciaisDe', () => {
  it('usa a primeira e a última palavra', () => {
    expect(iniciaisDe('Padaria Souza')).toBe('PS');
    expect(iniciaisDe('Clínica Odontológica Bom Sorriso')).toBe('CS');
  });

  it('aceita nome de uma palavra só', () => {
    expect(iniciaisDe('Marketize')).toBe('M');
  });

  it('não quebra com espaços sobrando ou nome vazio', () => {
    expect(iniciaisDe('  Barbearia   Vintage  ')).toBe('BV');
    expect(iniciaisDe('   ')).toBe('');
  });
});

describe('Avatar', () => {
  /**
   * Ele quase sempre aparece ao lado do nome que representa. Anunciá-lo faria
   * o leitor de tela dizer "Padaria Souza" duas vezes.
   */
  it('é decorativo quando o nome está ao lado', () => {
    render(
      <span>
        <Avatar nome="Padaria Souza" />
        Padaria Souza
      </span>,
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('é anunciado quando aparece sozinho', () => {
    render(<Avatar nome="Padaria Souza" rotulo="Conta: Padaria Souza" />);

    expect(screen.getByRole('img', { name: 'Conta: Padaria Souza' })).toBeInTheDocument();
  });

  /**
   * §1.5 — o totalmente arredondado é reservado ao que se aperta. Avatar é
   * mídia, e um círculo dentro de uma lista convida ao clique que ele não
   * atende.
   */
  it('usa o raio de mídia, não o de controle', () => {
    const { container } = render(<Avatar nome="Padaria Souza" />);

    expect(container.firstElementChild).toHaveClass('rounded-midia');
  });
});
