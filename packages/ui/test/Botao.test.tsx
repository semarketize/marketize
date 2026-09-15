/**
 * O botão testado pelo que a pessoa faz com ele, não pelas classes que ele
 * imprime. Asserção sobre className testaria a implementação e passaria
 * mesmo com o botão quebrado.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Botao } from '../src/componentes/Botao';

describe('Botao', () => {
  it('dispara a ação ao ser clicado', async () => {
    const aoClicar = vi.fn();
    render(<Botao onClick={aoClicar}>Enviar solicitação</Botao>);

    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }));

    expect(aoClicar).toHaveBeenCalledOnce();
  });

  it('é alcançável e acionável só pelo teclado', async () => {
    const aoClicar = vi.fn();
    render(<Botao onClick={aoClicar}>Aprovar</Botao>);

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Aprovar' })).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    expect(aoClicar).toHaveBeenCalledOnce();
  });

  it('desabilitado não dispara a ação', async () => {
    const aoClicar = vi.fn();
    render(
      <Botao onClick={aoClicar} disabled>
        Começar o questionário
      </Botao>,
    );

    await userEvent.click(screen.getByRole('button'));

    expect(aoClicar).not.toHaveBeenCalled();
  });

  it('carregando também não dispara — o clique duplo é o caminho do envio em dobro', async () => {
    const aoClicar = vi.fn();
    render(
      <Botao onClick={aoClicar} carregando>
        Criar conta grátis
      </Botao>,
    );

    await userEvent.click(screen.getByRole('button'));

    expect(aoClicar).not.toHaveBeenCalled();
  });

  it('carregando anuncia a espera e mantém o rótulo', () => {
    render(
      <Botao carregando variante="primaria">
        Criar conta grátis
      </Botao>,
    );

    const botao = screen.getByRole('button');
    // O rótulo não some: trocar o texto por um spinner tira a única pista do
    // que está acontecendo, e a largura do botão saltaria (§4).
    expect(botao).toHaveAccessibleName('Criar conta grátis');
    expect(botao).toHaveAttribute('aria-busy', 'true');
  });

  it('desabilitado não anuncia espera — são estados diferentes', () => {
    render(<Botao disabled>Ver contas</Botao>);

    expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy');
  });

  it('desabilitado sai da ordem de tabulação', async () => {
    render(
      <>
        <Botao disabled>Desabilitado</Botao>
        <Botao>Seguinte</Botao>
      </>,
    );

    await userEvent.tab();

    expect(screen.getByRole('button', { name: 'Seguinte' })).toHaveFocus();
  });
});
