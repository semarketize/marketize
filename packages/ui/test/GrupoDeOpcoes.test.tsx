import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GrupoDeOpcoes, type OpcaoDeEscolha } from '../src/componentes/GrupoDeOpcoes';

const OPCOES: OpcaoDeEscolha[] = [
  { valor: 'mensagem', rotulo: 'Mensagem no WhatsApp', descricao: 'A pessoa te chama.' },
  { valor: 'ligacao', rotulo: 'Ligação' },
  { valor: 'visita', rotulo: 'Visita à loja' },
];

function Controlado({ inicial = '' }: { inicial?: string }) {
  const [valor, setValor] = useState(inicial);
  return (
    <GrupoDeOpcoes
      rotulo="O que conta como resultado"
      opcoes={OPCOES}
      valor={valor}
      aoEscolher={setValor}
    />
  );
}

describe('GrupoDeOpcoes', () => {
  /**
   * `<input type="radio">` de verdade, e não uma `<div role="radiogroup">`
   * montada à mão: o nativo já traz o agrupamento, as setas, o Home/End e o
   * anúncio de posição. Reimplementar isso é como se perde metade.
   */
  it('são rádios de verdade, agrupados', () => {
    render(<Controlado />);

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);

    const nomes = new Set(radios.map((r) => r.getAttribute('name')));
    expect(nomes.size, 'todos precisam do mesmo `name` para serem um grupo').toBe(1);
  });

  it('a pergunta nomeia o grupo', () => {
    render(<Controlado />);

    expect(screen.getByRole('group', { name: 'O que conta como resultado' })).toBeInTheDocument();
  });

  it('clicar no cartão inteiro escolhe a opção', async () => {
    const usuario = userEvent.setup();
    render(<Controlado />);

    await usuario.click(screen.getByText('Ligação'));

    expect(screen.getByRole('radio', { name: /Ligação/ })).toBeChecked();
  });

  /**
   * A navegação por seta é de graça no rádio nativo, e é justamente o que se
   * perderia ao montar o grupo com `<div>` e `onClick`.
   */
  it('as setas movem entre as opções', async () => {
    const usuario = userEvent.setup();
    render(<Controlado inicial="mensagem" />);

    screen.getByRole('radio', { name: /Mensagem/ }).focus();
    await usuario.keyboard('{ArrowDown}');

    expect(screen.getByRole('radio', { name: /Ligação/ })).toBeChecked();
  });

  it('opção desabilitada não é escolhível', async () => {
    const aoEscolher = vi.fn();
    const usuario = userEvent.setup();
    render(
      <GrupoDeOpcoes
        rotulo="Plataforma"
        opcoes={[
          { valor: 'meta', rotulo: 'Meta' },
          { valor: 'google', rotulo: 'Google', desabilitada: true },
        ]}
        valor="meta"
        aoEscolher={aoEscolher}
      />,
    );

    await usuario.click(screen.getByText('Google'));

    expect(aoEscolher).not.toHaveBeenCalled();
  });

  it('o erro é anunciado e marca o grupo como inválido', () => {
    render(
      <GrupoDeOpcoes
        rotulo="O que conta como resultado"
        opcoes={OPCOES}
        valor=""
        aoEscolher={() => {}}
        erro="Escolha uma das opções."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Escolha uma das opções.');
    expect(screen.getByRole('group')).toHaveAttribute('aria-invalid', 'true');
  });

  /**
   * §2 — cor nunca transmite estado sozinha. A borda azul precisa de uma
   * segunda pista, e aqui é o certo dentro do círculo.
   */
  it('o escolhido tem uma segunda pista além da cor', () => {
    const { container } = render(<Controlado inicial="ligacao" />);

    const rotulo = screen.getByText('Ligação').closest('label');
    expect(rotulo?.querySelector('svg'), 'falta o certo no item escolhido').toBeInTheDocument();

    const naoEscolhido = screen.getByText('Visita à loja').closest('label');
    expect(naoEscolhido?.querySelector('svg')).not.toBeInTheDocument();
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  /**
   * `sr-only` e não `display: none`: escondido de verdade tiraria o rádio da
   * ordem de tabulação e do leitor de tela — o grupo viraria decoração.
   */
  it('o rádio continua alcançável por teclado', () => {
    render(<Controlado inicial="mensagem" />);

    const radio = screen.getByRole('radio', { name: /Mensagem/ });
    radio.focus();

    expect(radio).toHaveFocus();
    expect(radio.className).toContain('sr-only');
  });
});
