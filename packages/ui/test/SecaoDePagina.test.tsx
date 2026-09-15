import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SecaoDePagina } from '../src/componentes/SecaoDePagina';
import { Card, TituloDeCard } from '../src/componentes/Card';

describe('SecaoDePagina', () => {
  /**
   * Uma `<section>` sem nome acessível não entra na lista de regiões do leitor
   * de tela. A composição em três níveis do ADR-0008 §5 existe justamente para
   * dar esse atalho — sem o nome, ela é só uma div com espaçamento.
   */
  it('é uma região nomeada, não uma div com espaço', () => {
    render(
      <SecaoDePagina titulo="Conexões">
        <p>Meta e Google</p>
      </SecaoDePagina>,
    );

    expect(screen.getByRole('region', { name: 'Conexões' })).toBeInTheDocument();
  });

  it('a descrição acompanha o título', () => {
    render(
      <SecaoDePagina titulo="Histórico" descricao="Cobranças dos últimos 12 meses">
        <p>Tabela</p>
      </SecaoDePagina>,
    );

    expect(screen.getByText('Cobranças dos últimos 12 meses')).toBeInTheDocument();
  });

  /**
   * A hierarquia é o produto desta composição: h1 na página, h2 na seção, h3 no
   * card. Enquanto `TituloDeCard` era `h2` fixo, um card dentro de uma seção
   * produzia dois h2 irmãos — e para quem navega por cabeçalhos a tela passava
   * a mentir sobre o que está dentro de quê.
   */
  it('seção e card não disputam o mesmo nível', () => {
    render(
      <SecaoDePagina titulo="O que está sendo cobrado">
        <Card>
          <TituloDeCard>Memória de cálculo</TituloDeCard>
        </Card>
      </SecaoDePagina>,
    );

    expect(
      screen.getByRole('heading', { name: 'O que está sendo cobrado', level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Memória de cálculo', level: 3 }),
    ).toBeInTheDocument();
  });

  /**
   * Card fora de seção pede o degrau do meio: pular de h1 para h3 quebra a
   * hierarquia pelo outro lado.
   */
  it('o card fora de seção pode assumir o degrau que falta', () => {
    render(<TituloDeCard como="h2">Quer trocar este criativo?</TituloDeCard>);

    expect(
      screen.getByRole('heading', { name: 'Quer trocar este criativo?', level: 2 }),
    ).toBeInTheDocument();
  });
});
