import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Tabela, type ColunaDeTabela } from '../src/componentes/Tabela';

type Conta = { id: string; nome: string; verba: string };

const CONTAS: Conta[] = [
  { id: 'a', nome: 'Padaria Souza', verba: 'R$ 2.000,00' },
  { id: 'b', nome: 'Barbearia Vintage', verba: 'R$ 850,00' },
];

const COLUNAS: Array<ColunaDeTabela<Conta>> = [
  { chave: 'nome', rotulo: 'Conta', celula: (c) => c.nome },
  { chave: 'verba', rotulo: 'Verba', numerica: true, celula: (c) => c.verba },
];

describe('Tabela', () => {
  /**
   * `<th scope="col">` é o que permite ao leitor de tela dizer "Verba, R$
   * 850,00" ao entrar na célula. Sem isso, quem navega por células precisa
   * decorar a ordem das colunas — e a tabela de contas do gestor é onde se
   * erra de conta, que é o risco central do ADR-0002.
   */
  it('associa cabeçalho e célula', () => {
    render(<Tabela rotulo="Contas" colunas={COLUNAS} itens={CONTAS} chaveDe={(c) => c.id} />);

    expect(screen.getByRole('columnheader', { name: 'Conta' })).toHaveAttribute('scope', 'col');
    expect(screen.getAllByRole('row')).toHaveLength(3); // cabeçalho + duas contas
  });

  it('nomeia a tabela para quem chega nela pelo leitor de tela', () => {
    render(
      <Tabela rotulo="Contas ativas" colunas={COLUNAS} itens={CONTAS} chaveDe={(c) => c.id} />,
    );

    expect(screen.getByRole('table', { name: 'Contas ativas' })).toBeInTheDocument();
  });

  /** §4 — números tabulares e alinhados à direita, para comparar por dígito. */
  it('alinha as colunas numéricas à direita', () => {
    render(<Tabela rotulo="Contas" colunas={COLUNAS} itens={CONTAS} chaveDe={(c) => c.id} />);

    expect(screen.getByRole('cell', { name: 'R$ 850,00' })).toHaveClass(
      'text-right',
      'tabular-nums',
    );
  });

  /** "Componente sem estado de carregamento, vazio e erro não está pronto" (§8). */
  it('mostra o estado vazio em vez de uma tabela sem linhas', () => {
    render(
      <Tabela
        rotulo="Contas"
        colunas={COLUNAS}
        itens={[]}
        chaveDe={(c) => c.id}
        vazio={<p>Nenhuma conta por aqui.</p>}
      />,
    );

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhuma conta por aqui.')).toBeInTheDocument();
  });

  it('sem estado vazio declarado, ainda renderiza o cabeçalho', () => {
    render(<Tabela rotulo="Contas" colunas={COLUNAS} itens={[]} chaveDe={(c) => c.id} />);

    expect(screen.getByRole('columnheader', { name: 'Conta' })).toBeInTheDocument();
  });
});
