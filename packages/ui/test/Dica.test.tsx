import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dica } from '../src/componentes/Dica';
import { Icone } from '../src/componentes/Icone';
import { Pausar } from '../src/icones';

/**
 * O §1.9 exige que botão só-ícone tenha `aria-label` **e** dica visível. Até
 * a `Dica` existir, o produto cumpria metade: rótulo acessível em todos,
 * dica em nenhum.
 */
function BotaoComDica() {
  return (
    <Dica texto="Pausar campanha">
      <button type="button" aria-label="Pausar campanha">
        <Icone de={Pausar} tamanho="acao" />
      </button>
    </Dica>
  );
}

describe('Dica', () => {
  it('o texto está no DOM desde o começo, só invisível', () => {
    render(<BotaoComDica />);

    // Presente e opaco, em vez de montado no hover: assim a transição tem de
    // onde partir, e nada salta de posição quando ela aparece (§4).
    const dica = screen.getByText('Pausar campanha', { selector: 'span' });
    expect(dica).toHaveClass('opacity-0');
  });

  it('o ponteiro revela a dica', async () => {
    const usuario = userEvent.setup();
    render(<BotaoComDica />);

    await usuario.hover(screen.getByRole('button'));

    expect(screen.getByText('Pausar campanha', { selector: 'span' })).toHaveClass('opacity-100');
  });

  /**
   * A metade que o `title` nativo nunca cumpriu: quem chega no botão pela
   * tecla Tab também precisa ver o que ele faz.
   */
  it('o foco por teclado revela a dica', async () => {
    const usuario = userEvent.setup();
    render(<BotaoComDica />);

    await usuario.tab();

    expect(screen.getByRole('button')).toHaveFocus();
    expect(screen.getByText('Pausar campanha', { selector: 'span' })).toHaveClass('opacity-100');
  });

  /** WCAG 1.4.13: conteúdo revelado no hover tem de poder ser dispensado. */
  it('Esc dispensa a dica sem mover o ponteiro', () => {
    render(<BotaoComDica />);
    const botao = screen.getByRole('button');

    fireEvent.mouseEnter(botao.parentElement as HTMLElement);
    expect(screen.getByText('Pausar campanha', { selector: 'span' })).toHaveClass('opacity-100');

    fireEvent.keyDown(botao, { key: 'Escape' });
    expect(screen.getByText('Pausar campanha', { selector: 'span' })).toHaveClass('opacity-0');
  });

  /**
   * A dica é `aria-hidden` porque o nome acessível já vem do `aria-label` do
   * gatilho. Sem isso, o leitor de tela anunciaria a mesma frase duas vezes
   * seguidas — e o botão passaria a ter um nome duplicado.
   */
  it('não duplica o anúncio do leitor de tela', () => {
    render(<BotaoComDica />);

    const dica = screen.getByText('Pausar campanha', { selector: 'span' });
    expect(dica).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByRole('button', { name: 'Pausar campanha' })).toHaveLength(1);
  });
});
