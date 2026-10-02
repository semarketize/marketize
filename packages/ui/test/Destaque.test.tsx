import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Destaque } from '../src/componentes/Destaque';

describe('Destaque', () => {
  it('o título é um cabeçalho — a faixa é uma seção da página, não decoração', () => {
    render(<Destaque titulo="O básico do dinheiro" />);

    expect(screen.getByRole('heading', { name: 'O básico do dinheiro' })).toBeInTheDocument();
  });

  it('com imagem, o alt chega à árvore de acessibilidade', () => {
    render(
      <Destaque
        titulo="Fotos que vendem"
        imagem="/capa.png"
        alt="Capa do curso Fotos que vendem"
      />,
    );

    // Duas composições no DOM — a empilhada do celular e a da faixa larga —
    // e as duas carregam a mesma imagem. O que importa é o alt estar lá.
    expect(screen.getAllByAltText('Capa do curso Fotos que vendem').length).toBeGreaterThan(0);
  });

  /**
   * A regra do §1.10: a superfície de espera nunca recebe texto. Escrever
   * sobre ela produziria texto sobre um cinza cuja composição final ninguém
   * conhece — e é o defeito que só aparece com a rede lenta.
   */
  it('carregando, não escreve nada sobre a superfície de espera', () => {
    render(
      <Destaque
        carregando
        titulo="O básico do dinheiro"
        sobretitulo="Continue de onde parou"
        descricao="Uma descrição que não pode aparecer."
        acao={<button type="button">Continuar</button>}
        apoio={<span>4 de 12 aulas</span>}
      />,
    );

    expect(screen.queryByText('O básico do dinheiro')).not.toBeInTheDocument();
    expect(screen.queryByText('Continue de onde parou')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText('4 de 12 aulas')).not.toBeInTheDocument();
  });

  it('a ação é renderizada por quem chama — navegar é link, agir é botão', () => {
    render(<Destaque titulo="Curso" acao={<a href="/aprender/curso/aula">Continuar</a>} />);

    expect(screen.getByRole('link', { name: 'Continuar' })).toBeInTheDocument();
  });

  it('sem sombra: é superfície da página, não camada acima dela', () => {
    const { container } = render(<Destaque titulo="Curso" />);
    const secao = container.querySelector('section');

    expect(secao?.className).not.toMatch(/shadow-/);
  });

  /**
   * O apoio aparece nas duas composições (empilhada e faixa larga) porque cada
   * uma some na largura da outra. Duas cópias no DOM é o preço; o que não pode
   * é sumir numa delas.
   */
  it('o apoio existe nas duas composições', () => {
    render(<Destaque titulo="Curso" apoio={<span data-teste="apoio">4 de 12</span>} />);

    expect(screen.getAllByText('4 de 12')).toHaveLength(2);
  });
});
