import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useRef } from 'react';
import { Modal } from '../src/componentes/Modal';
import { Botao } from '../src/componentes/Botao';

/**
 * O happy-dom implementa `showModal`, `close` e os eventos `close` e `cancel`,
 * então não há dublê aqui. O que ele **não** implementa é o trap de foco, a
 * inércia do fundo e o `::backdrop` — tudo isso é do navegador e vem de graça
 * com o `<dialog>`. Por isso estes testes cobrem o que é nosso: a sincronia
 * entre a prop e o elemento, o nome acessível, e as três decisões que o
 * componente toma por conta própria (backdrop, rolagem, foco inicial).
 */
describe('Modal', () => {
  it('fechado não aparece', () => {
    render(
      <Modal aberto={false} titulo="Conectar conta de anúncios" aoFechar={() => {}}>
        <p>Conteúdo</p>
      </Modal>,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('o título é o nome acessível, e a descrição a descrição', () => {
    render(
      <Modal
        aberto
        titulo="Conectar conta de anúncios"
        descricao="A conta continua no seu nome."
        aoFechar={() => {}}
      />,
    );

    const dialogo = screen.getByRole('dialog', { name: 'Conectar conta de anúncios' });
    expect(dialogo).toHaveAccessibleDescription('A conta continua no seu nome.');
  });

  /**
   * §1.9 — botão sem texto leva rótulo, e o rótulo nomeia **o que** fecha.
   * "Fechar" sozinho, numa tela com vários pontos de saída, não diz qual.
   */
  it('o botão de fechar nomeia o que está fechando', () => {
    render(<Modal aberto titulo="Interromper escrita dos agentes" aoFechar={() => {}} />);

    expect(
      screen.getByRole('button', { name: 'Fechar Interromper escrita dos agentes' }),
    ).toBeInTheDocument();
  });

  /**
   * Controlado, como o resto do pacote: o Esc **avisa** quem chama, não decide
   * sozinho. Um modal que se fecha por conta própria deixa o estado de quem
   * chama dizendo "aberto" com a tela já vazia, e o clique seguinte não reabre
   * nada.
   */
  it('Esc avisa quem chama em vez de fechar por conta própria', () => {
    const aoFechar = vi.fn();
    render(<Modal aberto titulo="Pausar campanha" aoFechar={aoFechar} />);

    const dialogo = screen.getByRole('dialog');
    fireEvent(dialogo, new Event('cancel', { cancelable: true, bubbles: false }));

    expect(aoFechar).toHaveBeenCalledOnce();
    expect(dialogo).toHaveAttribute('open');
  });

  /**
   * Rede de segurança para o fechamento que não passa pelo Esc nem pelos
   * nossos botões — um `<form method="dialog">` dentro das ações, por
   * exemplo. Sem isto o dialog fecha e quem chama continua achando que está
   * aberto: estado travado, modal que não reabre.
   */
  it('fechamento fora do nosso controle também avisa quem chama', () => {
    const aoFechar = vi.fn();
    render(<Modal aberto titulo="Revogar acesso" aoFechar={aoFechar} />);

    (screen.getByRole('dialog') as HTMLDialogElement).close();

    expect(aoFechar).toHaveBeenCalledOnce();
  });

  describe('clique no vazio', () => {
    it('fecha quando o gesto inteiro aconteceu fora do conteúdo', () => {
      const aoFechar = vi.fn();
      render(<Modal aberto titulo="Trocar criativo" aoFechar={aoFechar} />);

      const dialogo = screen.getByRole('dialog');
      fireEvent.mouseDown(dialogo);
      fireEvent.click(dialogo);

      expect(aoFechar).toHaveBeenCalledOnce();
    });

    /**
     * O bug que este componente tinha: arrastar para selecionar uma frase de
     * dentro do modal e soltar o botão fora produz um `click` cujo alvo é o
     * `<dialog>` — indistinguível de um clique no vazio. Num modal com
     * formulário, selecionar texto descartava o que a pessoa tinha escrito.
     */
    it('não fecha quando o gesto começou dentro do conteúdo', () => {
      const aoFechar = vi.fn();
      render(
        <Modal aberto titulo="Pedir ajuste" aoFechar={aoFechar}>
          <p>Texto que a pessoa quer selecionar</p>
        </Modal>,
      );

      fireEvent.mouseDown(screen.getByText('Texto que a pessoa quer selecionar'));
      fireEvent.click(screen.getByRole('dialog'));

      expect(aoFechar).not.toHaveBeenCalled();
    });

    it('não fecha quando quem chama desligou — há trabalho a perder', () => {
      const aoFechar = vi.fn();
      render(
        <Modal aberto titulo="Nova solicitação" aoFechar={aoFechar} fecharNoBackdrop={false} />,
      );

      const dialogo = screen.getByRole('dialog');
      fireEvent.mouseDown(dialogo);
      fireEvent.click(dialogo);

      expect(aoFechar).not.toHaveBeenCalled();
    });
  });

  describe('foco inicial', () => {
    /**
     * `showModal()` sozinho foca o primeiro focável, que aqui é o botão de
     * fechar — o leitor de tela anunciaria a saída antes da pergunta, que é o
     * avesso de uma confirmação (§4).
     */
    it('pousa no diálogo, para o título ser anunciado antes da saída', () => {
      render(<Modal aberto titulo="Bloquear a conta da Padaria Souza?" aoFechar={() => {}} />);

      expect(screen.getByRole('dialog')).toHaveFocus();
    });

    it('vai para onde quem chama indicar', () => {
      function ComCampo() {
        const campo = useRef<HTMLInputElement>(null);
        return (
          <Modal aberto titulo="Mudar o teto de gasto" aoFechar={() => {}} focoInicial={campo}>
            <input ref={campo} aria-label="Teto mensal" />
          </Modal>
        );
      }
      render(<ComCampo />);

      expect(screen.getByLabelText('Teto mensal')).toHaveFocus();
    });
  });

  describe('rolagem do fundo', () => {
    /**
     * `showModal()` deixa a página inerte para clique e para leitor de tela,
     * mas não para a roda do mouse: em Safari iOS o fundo corre por baixo do
     * modal e a pessoa perde a posição de leitura que tinha antes de abrir.
     */
    it('trava enquanto aberto e devolve ao fechar', () => {
      const { rerender } = render(<Modal aberto titulo="Conectar conta" aoFechar={() => {}} />);
      expect(document.body.style.overflow).toBe('hidden');

      rerender(<Modal aberto={false} titulo="Conectar conta" aoFechar={() => {}} />);
      expect(document.body.style.overflow).not.toBe('hidden');
    });

    it('devolve também quando o modal desmonta aberto', () => {
      const { unmount } = render(<Modal aberto titulo="Conectar conta" aoFechar={() => {}} />);
      unmount();

      expect(document.body.style.overflow).not.toBe('hidden');
    });
  });

  /**
   * O bug mais grave que este componente tinha: sem teto de altura e sem
   * rolagem interna, um modal mais alto que a janela centralizava, cortava o
   * topo e **deixava o rodapé inalcançável** — exatamente onde ficam "Aprovar"
   * e "Cancelar".
   *
   * O teste é estrutural em vez de visual porque é a estrutura que garante o
   * comportamento: se as ações estiverem dentro da faixa que rola, elas voltam
   * a sair de alcance por mais que a altura esteja limitada.
   */
  it('as ações ficam fora da faixa que rola', () => {
    render(
      <Modal
        aberto
        titulo="Aprovar plano de mídia"
        aoFechar={() => {}}
        acoes={<Botao>Aprovar plano</Botao>}
      >
        <p>Documento longo</p>
      </Modal>,
    );

    const faixaQueRola = screen.getByText('Documento longo').parentElement;
    const aprovar = screen.getByRole('button', { name: 'Aprovar plano' });

    expect(faixaQueRola).toHaveClass('overflow-y-auto');
    expect(faixaQueRola).not.toContainElement(aprovar);
  });

  /**
   * O padrão que o próprio JSDoc do Modal recomenda — montar sob condição,
   * para o conteúdo nascer limpo a cada abertura — e que estava quebrado.
   *
   * A limpeza do efeito chama `close()`, e `close()` dispara o evento `close`,
   * que a rede de segurança acima interpreta como "fecharam por fora" e
   * repassa a quem chama. Quem chama desmonta o modal, e ele pisca e some
   * antes de terminar de abrir. Em desenvolvimento o React roda todo efeito
   * duas vezes de propósito (efeito → limpeza → efeito) justamente para expor
   * acoplamentos assim; aqui o teste força a mesma sequência remontando.
   */
  it('montado já aberto, não avisa fechamento que ele mesmo provocou', () => {
    const aoFechar = vi.fn();

    // `StrictMode` é o que reproduz: dentro dele o React monta, roda o efeito,
    // roda a limpeza e roda o efeito de novo, com o componente ainda montado —
    // exatamente a sequência do navegador em desenvolvimento. Um `unmount()`
    // comum não serve: ali o React já desligou os handlers antes de o `close`
    // chegar, e o teste passava com e sem a correção.
    render(
      <StrictMode>
        <Modal aberto titulo="Ler notificação" aoFechar={aoFechar} />
      </StrictMode>,
    );

    expect(aoFechar).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('o clique no botão de fechar avisa quem chama', async () => {
    const aoFechar = vi.fn();
    const usuario = userEvent.setup();
    render(<Modal aberto titulo="Trocar criativo" aoFechar={aoFechar} />);

    await usuario.click(screen.getByRole('button', { name: 'Fechar Trocar criativo' }));

    expect(aoFechar).toHaveBeenCalledOnce();
  });
});
