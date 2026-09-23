import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  Assistente,
  NavegacaoDoAssistente,
  type PassoDoAssistente,
} from '../src/componentes/Assistente';

function Fluxo({
  aoConcluir = () => {},
  bloquearNoSegundo = false,
}: {
  aoConcluir?: () => void;
  bloquearNoSegundo?: boolean;
}) {
  const [atual, setAtual] = useState(0);

  const passos: PassoDoAssistente[] = [
    { id: 'a', titulo: 'O que anunciar', conteudo: <p>Primeiro</p>, pronto: true },
    {
      id: 'b',
      titulo: 'Quanto investir',
      conteudo: <p>Segundo</p>,
      pronto: !bloquearNoSegundo,
    },
    { id: 'c', titulo: 'Revisar', conteudo: <p>Terceiro</p>, pronto: true },
  ];

  // O corpo e a navegação vêm separados de propósito: dentro de um `Modal` a
  // navegação vai para o slot `acoes`, que fica fixo enquanto o corpo rola.
  // Aqui o teste monta os dois lado a lado, como qualquer consumidor faria.
  return (
    <>
      <Assistente passos={passos} atual={atual} />
      <NavegacaoDoAssistente
        passos={passos}
        atual={atual}
        aoIr={setAtual}
        aoConcluir={aoConcluir}
      />
    </>
  );
}

describe('Assistente', () => {
  it('mostra um passo por vez, com o progresso em texto', () => {
    render(<Fluxo />);

    expect(screen.getByText('Passo 1 de 3')).toBeInTheDocument();
    expect(screen.getByText('Primeiro')).toBeInTheDocument();
    expect(screen.queryByText('Segundo')).not.toBeInTheDocument();
  });

  it('continuar avança e voltar retrocede', async () => {
    const usuario = userEvent.setup();
    render(<Fluxo />);

    await usuario.click(screen.getByRole('button', { name: /Continuar/ }));
    expect(screen.getByText('Segundo')).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: /Voltar/ }));
    expect(screen.getByText('Primeiro')).toBeInTheDocument();
  });

  /**
   * "Voltar" some no primeiro passo em vez de ficar cinza: mostrá-lo
   * desabilitado sugeriria que existe algo antes.
   */
  it('não há "Voltar" no primeiro passo', () => {
    render(<Fluxo />);

    expect(screen.queryByRole('button', { name: /Voltar/ })).not.toBeInTheDocument();
  });

  /**
   * Barrar o avanço no passo onde o dado falta é o que evita a validação
   * aparecer só no fim — que é onde ela custa mais caro para corrigir.
   */
  it('o passo incompleto trava o avanço', async () => {
    const usuario = userEvent.setup();
    render(<Fluxo bloquearNoSegundo />);

    await usuario.click(screen.getByRole('button', { name: /Continuar/ }));

    expect(screen.getByText('Segundo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continuar/ })).toBeDisabled();
  });

  it('no último passo, a ação vira concluir', async () => {
    const concluir = vi.fn();
    const usuario = userEvent.setup();
    render(<Fluxo aoConcluir={concluir} />);

    await usuario.click(screen.getByRole('button', { name: /Continuar/ }));
    await usuario.click(screen.getByRole('button', { name: /Continuar/ }));

    expect(screen.queryByRole('button', { name: /Continuar/ })).not.toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(concluir).toHaveBeenCalledOnce();
  });

  /**
   * Sem isto, quem clica em "Continuar" fica com o foco no rodapé, de onde
   * precisaria tabular para trás para descobrir o que mudou — e quem usa
   * leitor de tela não recebe notícia nenhuma de que a tela inteira trocou.
   */
  it('trocar de passo leva o foco para o título novo', async () => {
    const usuario = userEvent.setup();
    render(<Fluxo />);

    await usuario.click(screen.getByRole('button', { name: /Continuar/ }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Quanto investir' })).toHaveFocus();
    });
  });
});
