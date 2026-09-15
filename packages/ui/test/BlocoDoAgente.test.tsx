import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BlocoDaEquipe, BlocoDoAgente } from '../src/componentes/BlocoDoAgente';

describe('BlocoDoAgente', () => {
  /**
   * ADR-0005, decisão 3 — três sinais redundantes, e os três obrigatórios:
   * superfície `signal-50`, filete de 2px à esquerda, rótulo textual.
   *
   * O rótulo é o que sobrevive ao daltonismo, e "saber o que veio da máquina é
   * requisito de confiança" num produto que pede verba de anúncio a alguém.
   */
  it('nomeia quem gerou o conteúdo, em texto', () => {
    render(<BlocoDoAgente agente="Estrategista">Plano.</BlocoDoAgente>);

    expect(screen.getByText(/Gerado pelo Estrategista/)).toBeInTheDocument();
  });

  it('carrega a superfície tingida, não só o rótulo', () => {
    const { container } = render(<BlocoDoAgente agente="Gestor de Mídia">Plano.</BlocoDoAgente>);

    expect(container.firstElementChild).toHaveClass('bg-signal-50');
  });

  /**
   * O filete de 2px à esquerda saiu na emenda de 11/09/2026 (ADR-0005). Este
   * teste prende a ausência: ele lia como sombra cortada e, dentro de um card,
   * empilhava duas molduras. O ícone ficou no lugar dele como segundo sinal.
   */
  it('não tem mais o filete de um lado só', () => {
    const { container } = render(<BlocoDoAgente agente="Estrategista">Plano.</BlocoDoAgente>);

    expect(container.firstElementChild?.className).not.toContain('border-l-2');
  });

  /**
   * Aninhado num card, o bloco não pode trazer a própria borda — seriam duas
   * molduras na mesma caixa, que foi a reclamação que originou a emenda.
   */
  it('a variante compacta dispensa a borda', () => {
    const { container } = render(
      <BlocoDoAgente agente="Estrategista" variante="compacto">
        Resposta.
      </BlocoDoAgente>,
    );

    const bloco = container.firstElementChild;
    expect(bloco).toHaveClass('bg-signal-50');
    expect(bloco?.className).not.toContain('border');
  });

  it('o horário acompanha a atribuição quando existe', () => {
    render(
      <BlocoDoAgente agente="Estrategista" quando="há 3 dias">
        Plano.
      </BlocoDoAgente>,
    );

    expect(screen.getByText(/há 3 dias/)).toBeInTheDocument();
  });

  /**
   * O ícone repete em forma o que o rótulo diz, então é decorativo — anunciá-lo
   * faria o leitor de tela dizer duas vezes que aquilo veio de um agente.
   */
  it('o ícone de atribuição é decorativo', () => {
    render(<BlocoDoAgente agente="Estrategista">Plano.</BlocoDoAgente>);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('BlocoDaEquipe', () => {
  /**
   * Resposta de pessoa não pode carregar sinal de IA. Atribuição errada é pior
   * que atribuição ausente: ela afirma algo falso sobre quem decidiu.
   */
  it('não usa nenhum sinal de atribuição de agente', () => {
    const { container } = render(<BlocoDaEquipe>Ajustamos por telefone.</BlocoDaEquipe>);
    const bloco = container.firstElementChild;

    expect(screen.getByText('Resposta da equipe')).toBeInTheDocument();
    expect(bloco?.className).not.toContain('signal-50');
    expect(container.querySelector('svg')).toBeNull();
  });
});
