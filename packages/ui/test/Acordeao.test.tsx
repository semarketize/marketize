import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Acordeao, type PassoDoAcordeao } from '../src/componentes/Acordeao';

const PASSOS: PassoDoAcordeao[] = [
  { id: 'a', titulo: 'Sobre o negócio', concluido: true, conteudo: <p>Conteúdo A</p> },
  { id: 'b', titulo: 'Quem são seus clientes', conteudo: <p>Conteúdo B</p> },
  { id: 'c', titulo: 'O que você quer', conteudo: <p>Conteúdo C</p> },
];

describe('Acordeao', () => {
  /**
   * O trabalho da tela é dizer qual é o **próximo** passo. Abrir o primeiro
   * não concluído é o que responde isso sem a pessoa procurar; abrir o
   * primeiro da lista devolveria a ela um passo que já está feito.
   */
  it('abre o primeiro passo não concluído', () => {
    render(<Acordeao rotulo="Blocos" passos={PASSOS} />);

    expect(screen.getByRole('button', { name: /Quem são seus clientes/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: /Sobre o negócio/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  /** §3 (Hick e Miller) — um aberto por vez, senão a tela volta a oferecer cinco decisões. */
  it('abrir um fecha o anterior', async () => {
    const usuario = userEvent.setup();
    render(<Acordeao rotulo="Blocos" passos={PASSOS} />);

    await usuario.click(screen.getByRole('button', { name: /O que você quer/ }));

    expect(screen.getByRole('button', { name: /O que você quer/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: /Quem são seus clientes/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('o cabeçalho controla a região que revela', () => {
    render(<Acordeao rotulo="Blocos" passos={PASSOS} />);
    const botao = screen.getByRole('button', { name: /Quem são seus clientes/ });

    const alvo = botao.getAttribute('aria-controls');
    expect(alvo).not.toBeNull();
    expect(document.getElementById(alvo as string)).not.toBeNull();
  });

  /**
   * O marcador troca de número para marca de confirmação. Os dois estados são
   * forma **e** cor (§1.3): um número azul contra um número cinza é a
   * distinção que some para quem não distingue os dois.
   */
  it('o passo concluído se anuncia como concluído', () => {
    render(<Acordeao rotulo="Blocos" passos={PASSOS} />);

    expect(screen.getByRole('img', { name: 'Concluído' })).toBeInTheDocument();
  });

  it('o conteúdo fica no DOM mesmo fechado — a altura é que anima', () => {
    render(<Acordeao rotulo="Blocos" passos={PASSOS} />);

    // Fechado, mas presente: sem isso a transição de altura não teria de onde
    // partir, e o conteúdo apareceria de um salto.
    expect(screen.getByText('Conteúdo A')).toBeInTheDocument();
  });

  /**
   * Estar no DOM e estar alcançável são coisas diferentes, e é aí que este
   * componente falhava: a utilidade `revelavel` esconde por altura e opacidade,
   * que são propriedades visuais. O passo fechado continuava recebendo Tab e
   * sendo anunciado — quem navega por teclado atravessava campos invisíveis, e
   * quem usa leitor de tela ouvia um passo que a tela dizia estar fechado.
   */
  it('o passo fechado não recebe foco nem é anunciado', () => {
    const comControles: PassoDoAcordeao[] = [
      { id: 'a', titulo: 'Sobre o negócio', conteudo: <button>Salvar negócio</button> },
      { id: 'b', titulo: 'Quem são seus clientes', conteudo: <button>Salvar clientes</button> },
    ];
    render(<Acordeao rotulo="Blocos" passos={comControles} />);

    // O primeiro está aberto: alcançável.
    expect(screen.getByText('Salvar negócio').closest('[inert]')).toBeNull();

    // O segundo está fechado: presente, porém inerte para teclado e para
    // leitor de tela.
    expect(screen.getByText('Salvar clientes').closest('[inert]')).not.toBeNull();
  });

  it('abrir um passo devolve o conteúdo dele ao teclado', async () => {
    const usuario = userEvent.setup();
    const comControles: PassoDoAcordeao[] = [
      { id: 'a', titulo: 'Sobre o negócio', conteudo: <button>Salvar negócio</button> },
      { id: 'b', titulo: 'Quem são seus clientes', conteudo: <button>Salvar clientes</button> },
    ];
    render(<Acordeao rotulo="Blocos" passos={comControles} />);

    await usuario.click(screen.getByRole('button', { name: /Quem são seus clientes/ }));

    expect(screen.getByText('Salvar clientes').closest('[inert]')).toBeNull();
    expect(screen.getByText('Salvar negócio').closest('[inert]')).not.toBeNull();
  });
});
