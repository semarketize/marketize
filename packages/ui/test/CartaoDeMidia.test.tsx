import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartaoDeMidia } from '../src/componentes/CartaoDeMidia';
import type { ComponenteDeLink } from '../src/componentes/menu-tipos';

/** O Link do framework entra por injeção; aqui basta uma âncora. */
const Link: ComponenteDeLink = ({ href, children, ...resto }) => (
  <a href={href} {...resto}>
    {children}
  </a>
);

describe('CartaoDeMidia', () => {
  /**
   * §1.9 — navegação é `<a>`, ação é `<button>`, e a diferença não é
   * decorativa: um cartão que abre modal disfarçado de link promete um
   * endereço que não existe e quebra o "abrir em nova aba" que qualquer
   * pessoa tenta num link.
   */
  it('com href, o cartão é um link', () => {
    render(<CartaoDeMidia titulo="Pão na chapa" href="/anuncios/c1" Link={Link} />);

    expect(screen.getByRole('link', { name: 'Pão na chapa' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('com aoAbrir, o cartão é um botão', () => {
    render(<CartaoDeMidia titulo="Vitrine de manhã" aoAbrir={() => {}} />);

    expect(screen.getByRole('button', { name: 'Vitrine de manhã' })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('o clique chega a quem abriu', async () => {
    const aoAbrir = vi.fn();
    const usuario = userEvent.setup();
    render(<CartaoDeMidia titulo="Fachada à noite" aoAbrir={aoAbrir} />);

    await usuario.click(screen.getByRole('button', { name: 'Fachada à noite' }));

    expect(aoAbrir).toHaveBeenCalledOnce();
  });

  /**
   * Navegar ganha de abrir quando os dois chegam juntos: um endereço real é
   * sempre mais útil que uma camada, e receber ambos é engano de quem chama,
   * não uma terceira intenção.
   */
  it('href e aoAbrir juntos: vence o link', () => {
    render(<CartaoDeMidia titulo="Bolo" href="/anuncios/c2" Link={Link} aoAbrir={() => {}} />);

    expect(screen.getByRole('link', { name: 'Bolo' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sem href e sem aoAbrir, o título é só texto', () => {
    render(<CartaoDeMidia titulo="Equipe da manhã" />);

    expect(screen.getByRole('heading', { name: 'Equipe da manhã' })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
