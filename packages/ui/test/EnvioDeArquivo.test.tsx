import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EnvioDeArquivo, type ArquivoEscolhido } from '../src/componentes/EnvioDeArquivo';

function arquivoDeTeste(nome = 'fachada.jpg'): File {
  return new File(['conteudo'], nome, { type: 'image/jpeg' });
}

describe('EnvioDeArquivo', () => {
  /**
   * Arrastar é atalho, nunca o único caminho: o público sobe foto de fachada
   * pelo telefone, no balcão, e quem usa teclado ou leitor de tela não arrasta.
   * O alvo real precisa ser um `<input type="file">` com rótulo.
   */
  it('o controle real é um campo de arquivo rotulado', () => {
    render(
      <EnvioDeArquivo
        rotulo="Criativos do negócio"
        arquivos={[]}
        aoEscolher={() => {}}
        aoRemover={() => {}}
      />,
    );

    const campo = screen.getByLabelText('Escolher arquivos');
    expect(campo).toHaveAttribute('type', 'file');
  });

  /**
   * A legenda dá o contexto do grupo, o que deixa o rótulo do controle livre
   * para dizer o que ele faz em vez de repetir o nome da seção.
   */
  it('a seção nomeia o grupo sem roubar o rótulo do controle', () => {
    render(
      <EnvioDeArquivo
        rotulo="Criativos do negócio"
        arquivos={[]}
        aoEscolher={() => {}}
        aoRemover={() => {}}
      />,
    );

    expect(screen.getByRole('group', { name: /Criativos do negócio/ })).toBeInTheDocument();
  });

  it('entrega os arquivos escolhidos a quem chamou', async () => {
    const aoEscolher = vi.fn();
    const usuario = userEvent.setup();
    render(
      <EnvioDeArquivo
        rotulo="Criativos"
        arquivos={[]}
        aoEscolher={aoEscolher}
        aoRemover={() => {}}
      />,
    );

    await usuario.upload(screen.getByLabelText('Escolher arquivos'), arquivoDeTeste());

    expect(aoEscolher).toHaveBeenCalledOnce();
    expect(aoEscolher.mock.calls[0]?.[0]?.[0]?.name).toBe('fachada.jpg');
  });

  it('o texto de apoio descreve o campo', () => {
    render(
      <EnvioDeArquivo
        rotulo="Criativos"
        apoio="JPG, PNG ou MP4, até 20 MB."
        arquivos={[]}
        aoEscolher={() => {}}
        aoRemover={() => {}}
      />,
    );

    expect(screen.getByLabelText('Escolher arquivos')).toHaveAccessibleDescription(
      'JPG, PNG ou MP4, até 20 MB.',
    );
  });

  /** §4 — a confirmação nomeia o objeto: "Remover" sozinho não diz o quê. */
  it('remover nomeia o arquivo', async () => {
    const aoRemover = vi.fn();
    const usuario = userEvent.setup();
    const escolhidos: ArquivoEscolhido[] = [{ id: '1', arquivo: arquivoDeTeste('vitrine.jpg') }];

    render(
      <EnvioDeArquivo
        rotulo="Criativos"
        arquivos={escolhidos}
        aoEscolher={() => {}}
        aoRemover={aoRemover}
      />,
    );

    await usuario.click(screen.getByRole('button', { name: 'Remover vitrine.jpg' }));

    expect(aoRemover).toHaveBeenCalledExactlyOnceWith('1');
  });

  /**
   * Um alvo de teclado, não dois.
   *
   * `sr-only` esconde da vista mas **não** tira da ordem de tabulação — foi o
   * que este teste pegou na primeira versão, que tinha o input escondido *e*
   * um `<button>` visível, somando dois pontos de parada para a mesma ação. A
   * área de soltar, por sua vez, não é focável: arrastar é atalho de mouse.
   */
  it('tem um único alvo de teclado, e é o campo de arquivo', async () => {
    const usuario = userEvent.setup();
    render(
      <EnvioDeArquivo
        rotulo="Criativos"
        arquivos={[]}
        aoEscolher={() => {}}
        aoRemover={() => {}}
      />,
    );

    await usuario.tab();
    expect(screen.getByLabelText('Escolher arquivos')).toHaveFocus();

    // O próximo Tab sai do componente: não há segundo controle para a mesma ação.
    await usuario.tab();
    expect(screen.getByLabelText('Escolher arquivos')).not.toHaveFocus();
  });
});
