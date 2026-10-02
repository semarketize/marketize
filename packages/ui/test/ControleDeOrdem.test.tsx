import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ControleDeOrdem } from '../src/componentes/ControleDeOrdem';

/** Uma lista de verdade, para o foco ter para onde ir e o índice mudar. */
function ListaReordenavel({ inicial = ['A', 'B', 'C'] }: { inicial?: string[] }) {
  const [itens, setItens] = useState(inicial);

  const trocar = (de: number, para: number) =>
    setItens((atual) => {
      const copia = [...atual];
      const [movido] = copia.splice(de, 1);
      if (movido !== undefined) copia.splice(para, 0, movido);
      return copia;
    });

  return (
    <ol>
      {itens.map((item, indice) => (
        <li key={item}>
          {item}
          <ControleDeOrdem
            rotuloDoItem={`Aula ${item}`}
            posicao={indice + 1}
            total={itens.length}
            aoSubir={() => trocar(indice, indice - 1)}
            aoDescer={() => trocar(indice, indice + 1)}
          />
        </li>
      ))}
    </ol>
  );
}

describe('ControleDeOrdem', () => {
  it('desabilita "subir" no topo e "descer" no fim — sem sumir', () => {
    render(<ListaReordenavel />);

    expect(screen.getByRole('button', { name: 'Mover Aula A para cima' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Mover Aula A para baixo' })).toBeEnabled();

    expect(screen.getByRole('button', { name: 'Mover Aula C para cima' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Mover Aula C para baixo' })).toBeDisabled();
  });

  it('mover reordena a lista', async () => {
    const usuario = userEvent.setup();
    render(<ListaReordenavel />);

    await usuario.click(screen.getByRole('button', { name: 'Mover Aula B para cima' }));

    const itens = screen.getAllByRole('listitem').map((li) => li.textContent?.[0]);
    expect(itens).toEqual(['B', 'A', 'C']);
  });

  /**
   * Quem usa leitor de tela não vê o item mudar de lugar. Sem o anúncio, a
   * ação não produz notícia nenhuma — o botão é acionado e o silêncio é
   * indistinguível de nada ter acontecido.
   */
  it('anuncia a nova posição', async () => {
    const usuario = userEvent.setup();
    render(<ListaReordenavel />);

    await usuario.click(screen.getByRole('button', { name: 'Mover Aula A para baixo' }));

    const status = screen.getAllByRole('status').find((s) => s.textContent !== '');
    expect(status).toHaveTextContent('Aula A movido para a posição 2 de 3.');
  });

  /**
   * O erro que quase toda implementação de reordenação comete: o item chega à
   * ponta, o botão acionado desabilita, e o navegador joga o foco no `<body>`
   * — tirando a pessoa da lista no meio da tarefa.
   */
  it('quando o botão acionado desabilita, o foco vai para o irmão', async () => {
    const usuario = userEvent.setup();
    render(<ListaReordenavel />);

    // B sobe para a posição 1: "subir" de B vira `disabled`.
    await usuario.click(screen.getByRole('button', { name: 'Mover Aula B para cima' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Mover Aula B para baixo' })).toHaveFocus();
    });
    expect(document.body).not.toHaveFocus();
  });

  it('o foco fica onde está quando o destino não é ponta', async () => {
    const usuario = userEvent.setup();
    render(<ListaReordenavel inicial={['A', 'B', 'C', 'D']} />);

    // A desce da 1 para a 2 — nem topo nem fim, então nada desabilita.
    await usuario.click(screen.getByRole('button', { name: 'Mover Aula A para baixo' }));

    expect(screen.getByRole('button', { name: 'Mover Aula A para baixo' })).toHaveFocus();
  });

  /** §1.9 — botão só-ícone leva `aria-label` **e** dica visível. */
  it('cada botão tem rótulo acessível e dica', async () => {
    const usuario = userEvent.setup();
    render(<ListaReordenavel />);

    const subir = screen.getByRole('button', { name: 'Mover Aula B para cima' });
    await usuario.hover(subir);

    expect(
      screen.getAllByText('Mover para cima').some((e) => e.className.includes('opacity-100')),
    ).toBe(true);
  });
});
