import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Carrossel } from '../src/componentes/Carrossel';

function comTresItens() {
  return render(
    <Carrossel rotulo="Conceitos em alta">
      <article>Depoimento</article>
      <article>Oferta</article>
      <article>Antes e depois</article>
    </Carrossel>,
  );
}

describe('Carrossel', () => {
  /**
   * O §12 de fluxo-e-navegacao.md rejeita rolagem lateral na navegação. Em
   * conteúdo ela é aceitável, mas só sob contrato — e a primeira cláusula é
   * que a fileira receba foco, senão quem usa teclado não consegue rolá-la.
   */
  it('a fileira é uma região focável e nomeada', async () => {
    comTresItens();

    const regiao = screen.getByRole('group', { name: 'Conceitos em alta' });
    expect(regiao).toHaveAttribute('tabindex', '0');

    await userEvent.tab();
    expect(regiao).toHaveFocus();
  });

  it('todo item continua alcançável — o carrossel não esconde de quem lê a página', () => {
    comTresItens();

    expect(screen.getByText('Depoimento')).toBeInTheDocument();
    expect(screen.getByText('Oferta')).toBeInTheDocument();
    expect(screen.getByText('Antes e depois')).toBeInTheDocument();
  });

  /**
   * Em happy-dom todo elemento mede zero, então `scrollWidth === clientWidth`
   * e o componente conclui — corretamente — que não há o que rolar. Nesse
   * caso as setas não aparecem: um controle que não faz nada é pior que
   * controle nenhum.
   */
  it('sem transbordo, não há setas', () => {
    comTresItens();

    expect(screen.queryByRole('button', { name: 'Ver próximos' })).not.toBeInTheDocument();
  });
});
