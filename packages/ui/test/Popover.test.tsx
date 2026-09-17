import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { Popover } from '../src/componentes/Popover';

/**
 * O happy-dom implementa `.show()`/`.close()` e o evento `close` — sondado
 * antes de escrever este arquivo. O que ele não faz sozinho, e que o `Popover`
 * gerencia à mão, é exatamente o que estes testes cobrem: foco ao abrir
 * (`.show()` não garante isso como `.showModal()` garante), Esc, e clique
 * fora que não briga com o próprio gatilho.
 */
describe('Popover', () => {
  it('fechado não aparece', () => {
    render(
      <ComGatilho aberto={false}>
        <p>Conteúdo</p>
      </ComGatilho>,
    );

    // `queryByRole`, não `queryByText`: o conteúdo continua no DOM enquanto
    // fechado (mesma escolha do Modal — é o que permite animar a saída), mas
    // um `<dialog>` sem `open` não tem papel nenhum na árvore de
    // acessibilidade, e é essa ausência que prova que o painel está fechado.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('aberto, o nome acessível é o título', () => {
    render(
      <ComGatilho aberto>
        <p>Conteúdo</p>
      </ComGatilho>,
    );

    expect(screen.getByRole('dialog', { name: 'Notificações' })).toBeInTheDocument();
  });

  /**
   * `.show()` não move o foco sozinho em todo motor — diferente de
   * `.showModal()`. Sem isto, o leitor de tela não anuncia nada quando o
   * painel abre: o foco fica preso no botão enquanto o conteúdo ao redor dele
   * muda.
   */
  it('move o foco para o painel ao abrir', () => {
    render(
      <ComGatilho aberto>
        <p>Conteúdo</p>
      </ComGatilho>,
    );

    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('Esc avisa quem chama', () => {
    const aoFechar = vi.fn();
    render(
      <Popover aberto aoFechar={aoFechar} titulo="Notificações" gatilho={{ current: null }}>
        <p>Conteúdo</p>
      </Popover>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(aoFechar).toHaveBeenCalledOnce();
  });

  it('clique fora do painel e do gatilho fecha', () => {
    const aoFechar = vi.fn();
    render(
      <Popover aberto aoFechar={aoFechar} titulo="Notificações" gatilho={{ current: null }}>
        <p>Conteúdo</p>
      </Popover>,
    );

    fireEvent.mouseDown(document.body);

    expect(aoFechar).toHaveBeenCalledOnce();
  });

  it('clique dentro do painel não fecha', () => {
    const aoFechar = vi.fn();
    render(
      <Popover aberto aoFechar={aoFechar} titulo="Notificações" gatilho={{ current: null }}>
        <p>Conteúdo</p>
      </Popover>,
    );

    fireEvent.mouseDown(screen.getByText('Conteúdo'));

    expect(aoFechar).not.toHaveBeenCalled();
  });

  /**
   * A regra que este componente existe para impor. Sem excluir o gatilho do
   * "clique fora", clicar nele de novo para fechar produzia o oposto: o
   * `mousedown` fechava primeiro, e o `click` do próprio botão — que faz o
   * toggle a partir do estado mais recente — reabria em seguida. O painel
   * parecia travado aberto para quem tentava fechá-lo pelo mesmo botão.
   */
  it('clicar no gatilho de novo fecha — não reabre sozinho', async () => {
    const usuario = userEvent.setup();
    render(<Toggle />);

    const botao = screen.getByRole('button', { name: 'Notificações' });

    await usuario.click(botao);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await usuario.click(botao);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  /**
   * Rede de segurança para o fechamento que não passa pelo Esc nem pelo
   * clique fora — mesmo raciocínio do `Modal`.
   */
  it('fechamento fora do nosso controle também avisa quem chama', () => {
    const aoFechar = vi.fn();
    render(
      <Popover aberto aoFechar={aoFechar} titulo="Notificações" gatilho={{ current: null }}>
        <p>Conteúdo</p>
      </Popover>,
    );

    (screen.getByRole('dialog') as HTMLDialogElement).close();

    expect(aoFechar).toHaveBeenCalledOnce();
  });

  /**
   * Diferença deliberada em relação ao `Modal`: o popover não escurece o
   * resto da tela, porque quem abre continua podendo interagir com o que está
   * atrás. `.show()` não cria `::backdrop` — só `.showModal()` cria.
   */
  it('não tem fundo escurecido — não é modal', () => {
    render(
      <ComGatilho aberto>
        <p>Conteúdo</p>
      </ComGatilho>,
    );

    const dialogo = screen.getByRole('dialog') as HTMLDialogElement;
    expect(dialogo.matches(':modal')).toBe(false);
  });
});

function ComGatilho({ aberto, children }: { aberto: boolean; children: React.ReactNode }) {
  const gatilho = useRef<HTMLButtonElement>(null);
  return (
    <div className="relative">
      <button ref={gatilho} type="button">
        Abrir
      </button>
      <Popover aberto={aberto} aoFechar={() => {}} titulo="Notificações" gatilho={gatilho}>
        {children}
      </Popover>
    </div>
  );
}

/** O mesmo padrão de `PainelDeNotificacoes`: o gatilho alterna o estado. */
function Toggle() {
  const [aberto, setAberto] = useState(false);
  const gatilho = useRef<HTMLButtonElement>(null);

  return (
    <div className="relative">
      <button ref={gatilho} type="button" onClick={() => setAberto((atual) => !atual)}>
        Notificações
      </button>
      <Popover
        aberto={aberto}
        aoFechar={() => setAberto(false)}
        titulo="Notificações"
        gatilho={gatilho}
      >
        <p>Conteúdo</p>
      </Popover>
    </div>
  );
}
