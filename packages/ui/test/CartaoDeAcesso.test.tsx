import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CartaoDeAcesso } from '../src/componentes/CartaoDeAcesso';
import type { ComponenteDeLink } from '../src/componentes/menu-tipos';
import { GerenciadorDeAnuncios } from '../src/icones';

/** O Link do framework entra por injeção; aqui basta uma âncora. */
const Link: ComponenteDeLink = ({ href, children, ...resto }) => (
  <a href={href} {...resto}>
    {children}
  </a>
);

describe('CartaoDeAcesso', () => {
  it('é um link, e o nome dele é o rótulo', () => {
    render(
      <CartaoDeAcesso
        rotulo="Gerenciador de anúncios"
        href="/anuncios"
        icone={GerenciadorDeAnuncios}
        Link={Link}
      />,
    );

    const elo = screen.getByRole('link', { name: 'Gerenciador de anúncios' });
    expect(elo).toHaveAttribute('href', '/anuncios');
  });

  /**
   * O cartão substituiu um item de menu, e item de menu não tinha apoio.
   *
   * O apoio existe porque o público deste cartão é diferente: quem chega por
   * link do agente talvez nunca tenha visto o portal, e "Gerenciador de
   * anúncios" sozinho não diz o que se resolve ali.
   */
  it('o apoio aparece e não entra no nome do link', () => {
    render(
      <CartaoDeAcesso
        rotulo="Cobranças"
        apoio="O que você já pagou à Marketize"
        href="/configuracoes/cobrancas"
        icone={GerenciadorDeAnuncios}
        Link={Link}
      />,
    );

    expect(screen.getByText('O que você já pagou à Marketize')).toBeInTheDocument();
    // O nome acessível é só o rótulo: o apoio fica fora da âncora de
    // propósito, senão o leitor de tela lê a frase inteira a cada tabulação
    // numa faixa de seis cartões.
    expect(screen.getByRole('link', { name: 'Cobranças' })).toBeInTheDocument();
  });

  it('sem apoio, não sobra parágrafo vazio', () => {
    const { container } = render(
      <CartaoDeAcesso
        rotulo="Aprender"
        href="/aprender"
        icone={GerenciadorDeAnuncios}
        Link={Link}
      />,
    );

    expect(container.querySelectorAll('p')).toHaveLength(0);
  });

  /**
   * Cor sozinha não transmite estado (§4, WCAG 1.4.1), e um número diz
   * **quanto**, que é o que faz alguém decidir entrar. Ponto colorido diria
   * "tem algo" para quem enxerga a cor, e nada para quem não enxerga.
   */
  it('o selo é conteúdo lido, não um ponto', () => {
    render(
      <CartaoDeAcesso
        rotulo="Solicitações"
        href="/configuracoes/solicitacoes"
        icone={GerenciadorDeAnuncios}
        Link={Link}
        selo={<span>2 esperando resposta</span>}
      />,
    );

    expect(screen.getByText('2 esperando resposta')).toBeInTheDocument();
  });

  /**
   * O título é `<h3>` porque o cartão vive dentro de uma `SecaoDePagina`, que
   * já abre com `<h2>`. Um `<h2>` aqui faria seis irmãos do título da faixa
   * na lista de cabeçalhos do leitor de tela, e a faixa deixaria de conter os
   * cartões.
   */
  it('o título é h3, para a faixa continuar sendo a seção', () => {
    render(
      <CartaoDeAcesso
        rotulo="Plano"
        href="/plano/midia"
        icone={GerenciadorDeAnuncios}
        Link={Link}
      />,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Plano' })).toBeInTheDocument();
  });
});
