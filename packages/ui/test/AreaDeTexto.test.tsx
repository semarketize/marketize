import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AreaDeTexto } from '../src/componentes/AreaDeTexto';

describe('AreaDeTexto', () => {
  it('encontra o campo pelo rótulo — é a associação que o leitor de tela usa', () => {
    render(<AreaDeTexto rotulo="Tom de voz" required />);

    expect(screen.getByLabelText(/Tom de voz/)).toBeInTheDocument();
  });

  it('o texto de apoio é anunciado junto com o campo', () => {
    render(<AreaDeTexto rotulo="Tom de voz" apoio="Como o negócio fala." required />);

    const campo = screen.getByLabelText(/Tom de voz/);
    const descrito = campo.getAttribute('aria-describedby') ?? '';
    expect(descrito).not.toBe('');
    expect(document.getElementById(descrito.split(' ')[0] as string)).toHaveTextContent(
      'Como o negócio fala.',
    );
  });

  it('campo não obrigatório é marcado como opcional no próprio rótulo', () => {
    render(<AreaDeTexto rotulo="Observações" />);

    expect(screen.getByText('(opcional)')).toBeInTheDocument();
  });

  /**
   * O contador existe para avisar **antes** de a pessoa perder texto. Passar do
   * limite precisa marcar o campo como inválido, não só pintar o número.
   */
  it('passar do limite marca o campo como inválido', () => {
    render(<AreaDeTexto rotulo="Objetivo" limite={10} escrito={12} required />);

    expect(screen.getByLabelText(/Objetivo/)).toHaveAttribute('aria-invalid', 'true');
  });

  /**
   * Mesma razão da `ref` de `Campo`: o `focoInicial` do `Modal` é o único
   * consumidor, e ela chega ao `<textarea>` pelo `...resto`. Quem enxugar o
   * spread não vai ver nada quebrar na tela — só o foco parar de pousar onde
   * devia num modal cujo único campo é um parágrafo.
   */
  it('a ref chega ao textarea, que é o que o foco inicial de um modal precisa', () => {
    const alvo = createRef<HTMLTextAreaElement>();
    render(<AreaDeTexto ref={alvo} rotulo="Tom de voz" required />);

    expect(alvo.current).toBe(screen.getByLabelText(/Tom de voz/));

    alvo.current?.focus();
    expect(screen.getByLabelText(/Tom de voz/)).toHaveFocus();
  });
});
