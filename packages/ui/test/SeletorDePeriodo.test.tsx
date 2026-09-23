import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SeletorDePeriodo } from '../src/componentes/SeletorDePeriodo';

const OPCOES = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
];

function Controlado() {
  const [ativo, setAtivo] = useState('7dias');
  return <SeletorDePeriodo opcoes={OPCOES} ativo={ativo} aoEscolher={setAtivo} />;
}

describe('SeletorDePeriodo', () => {
  /**
   * `radiogroup` e não um grupo de botões soltos: sem o papel, o leitor de
   * tela anuncia três botões independentes e a relação de "escolha uma destas"
   * some — junto com o "2 de 3" que diz quantas opções existem.
   */
  it('é um grupo de escolha única, nomeado', () => {
    render(<Controlado />);

    expect(screen.getByRole('radiogroup', { name: 'Período dos números' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('o selecionado se anuncia como tal', () => {
    render(<Controlado />);

    expect(screen.getByRole('radio', { name: '7 dias' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Hoje' })).not.toBeChecked();
  });

  it('escolher troca o período', async () => {
    const usuario = userEvent.setup();
    render(<Controlado />);

    await usuario.click(screen.getByRole('radio', { name: '30 dias' }));

    expect(screen.getByRole('radio', { name: '30 dias' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '7 dias' })).not.toBeChecked();
  });

  /** §1.9 — o ícone acompanha, o rótulo acessível é quem nomeia. */
  it('o ícone não é anunciado', () => {
    const { container } = render(<Controlado />);

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
