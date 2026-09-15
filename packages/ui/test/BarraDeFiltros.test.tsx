import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BarraDeFiltros, type OpcaoDeFiltro } from '../src/componentes/BarraDeFiltros';

const OPCOES: OpcaoDeFiltro[] = [
  { valor: 'todas', rotulo: 'Todas', contagem: 12 },
  { valor: 'ativa', rotulo: 'No ar', contagem: 3 },
  { valor: 'pausada', rotulo: 'Pausadas' },
];

describe('BarraDeFiltros', () => {
  /**
   * `aria-pressed` e não `aria-selected`: são botões alternáveis, não itens de
   * uma lista. O leitor de tela anuncia "pressionado", que é o estado que a
   * pessoa precisa recuperar ao voltar para a barra depois de ler a lista.
   */
  it('marca o filtro ativo no papel, não só no fundo', () => {
    render(
      <BarraDeFiltros
        rotulo="Filtrar campanhas"
        opcoes={OPCOES}
        ativo="ativa"
        aoEscolher={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: /No ar/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Todas/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('nomeia o grupo de filtros', () => {
    render(
      <BarraDeFiltros
        rotulo="Filtrar campanhas"
        opcoes={OPCOES}
        ativo="todas"
        aoEscolher={() => {}}
      />,
    );

    expect(screen.getByRole('group', { name: 'Filtrar campanhas' })).toBeInTheDocument();
  });

  it('a contagem entra no nome acessível do chip', () => {
    render(<BarraDeFiltros rotulo="Filtrar" opcoes={OPCOES} ativo="todas" aoEscolher={() => {}} />);

    expect(screen.getByRole('button', { name: 'No ar 3' })).toBeInTheDocument();
  });

  it('escolhe por teclado', async () => {
    const aoEscolher = vi.fn();
    const usuario = userEvent.setup();
    render(
      <BarraDeFiltros rotulo="Filtrar" opcoes={OPCOES} ativo="todas" aoEscolher={aoEscolher} />,
    );

    await usuario.tab();
    await usuario.tab();
    await usuario.keyboard('{Enter}');

    expect(aoEscolher).toHaveBeenCalledExactlyOnceWith('ativa');
  });

  it('opção sem contagem não inventa um número', () => {
    render(<BarraDeFiltros rotulo="Filtrar" opcoes={OPCOES} ativo="todas" aoEscolher={() => {}} />);

    expect(screen.getByRole('button', { name: 'Pausadas' })).toBeInTheDocument();
  });
});
