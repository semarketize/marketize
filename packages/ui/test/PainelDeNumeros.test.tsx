import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PainelDeNumeros } from '../src/componentes/PainelDeNumeros';

describe('PainelDeNumeros', () => {
  it('o destaque é o número, e o rótulo é o apoio dele', () => {
    render(<PainelDeNumeros destaque={{ valor: 'R$ 373,10', rotulo: 'investidos em 7 dias' }} />);

    expect(screen.getByText('R$ 373,10')).toBeInTheDocument();
    expect(screen.getByText('investidos em 7 dias')).toBeInTheDocument();
  });

  /**
   * Sem apoio e sem medidor, o painel é só o número — e não sobra estrutura
   * vazia desenhando uma caixa que não contém nada.
   */
  it('sem apoio e sem medidor, nada de parágrafo ou barra sobrando', () => {
    const { container } = render(
      <PainelDeNumeros destaque={{ valor: '86', rotulo: 'resultados' }} />,
    );

    expect(container.querySelectorAll('p')).toHaveLength(2);
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
  });

  /**
   * O medidor é o que dá régua ao número: "R$ 373,10" sozinho não responde
   * se é muito, pouco, ou quanto falta.
   */
  it('o medidor aparece com a descrição que dá a régua', () => {
    render(
      <PainelDeNumeros
        destaque={{ valor: 'R$ 373,10', rotulo: 'investidos' }}
        medidor={{
          de: 373,
          ate: 1700,
          rotulo: 'Do previsto para o mês',
          descricao: 'R$ 373,10 de R$ 1.700,00',
        }}
      />,
    );

    expect(screen.getByText('R$ 373,10 de R$ 1.700,00')).toBeInTheDocument();
  });

  it('o apoio entra como frase, não como mais um número solto', () => {
    render(
      <PainelDeNumeros
        destaque={{ valor: 'R$ 373,10', rotulo: 'investidos' }}
        apoio={<>Viraram 86 resultados, a R$ 4,34 cada.</>}
      />,
    );

    expect(screen.getByText('Viraram 86 resultados, a R$ 4,34 cada.')).toBeInTheDocument();
  });
});
