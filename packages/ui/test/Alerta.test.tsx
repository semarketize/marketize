import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Alerta } from '../src/componentes/Alerta';

describe('Alerta', () => {
  it('erro interrompe o leitor de tela; o resto apenas informa', () => {
    const { rerender } = render(<Alerta tom="erro">Não consegui salvar.</Alerta>);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(<Alerta tom="informacao">Seu plano está sendo montado.</Alerta>);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('o tom chega em texto, não só em cor', () => {
    render(<Alerta tom="erro">Não consegui salvar.</Alerta>);

    // §4 e WCAG 1.4.1: quem não distingue as cores precisa receber a mesma
    // informação. O rótulo textual vai para o leitor de tela.
    expect(screen.getByRole('alert')).toHaveTextContent('Erro:');
  });
});
