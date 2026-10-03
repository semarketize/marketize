/**
 * O §8 do design system diz: "rótulo associado a todo campo de formulário".
 * Associação é coisa que quebra em silêncio — o campo continua aparecendo,
 * só deixa de ser anunciado. Só teste pega.
 */
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Campo } from '../src/componentes/Campo';

describe('Campo', () => {
  it('encontra o input pelo rótulo — é a associação que o leitor de tela usa', () => {
    render(<Campo rotulo="E-mail" name="email" type="email" required />);

    expect(screen.getByLabelText(/E-mail/)).toBeInstanceOf(HTMLInputElement);
  });

  it('clicar no rótulo move o foco para o campo', async () => {
    render(<Campo rotulo="Nome do seu negócio" name="negocio" required />);

    await userEvent.click(screen.getByText(/Nome do seu negócio/));

    expect(screen.getByLabelText(/Nome do seu negócio/)).toHaveFocus();
  });

  it('o texto de apoio é anunciado junto com o campo', () => {
    render(<Campo rotulo="Senha" type="password" required apoio="Pelo menos 10 caracteres." />);

    expect(screen.getByLabelText(/Senha/)).toHaveAccessibleDescription('Pelo menos 10 caracteres.');
  });

  it('o erro é anunciado e marca o campo como inválido', () => {
    render(<Campo rotulo="Senha" type="password" required erro="Use pelo menos 10 caracteres." />);

    const input = screen.getByLabelText(/Senha/);
    // Cor nunca sozinha (§4): a borda vermelha vem acompanhada de texto, e o
    // texto chega ao leitor de tela por aria-describedby.
    expect(input).toHaveAccessibleDescription('Use pelo menos 10 caracteres.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('sem erro, o campo não se anuncia como inválido', () => {
    render(<Campo rotulo="E-mail" type="email" required />);

    expect(screen.getByLabelText(/E-mail/)).not.toHaveAttribute('aria-invalid');
  });

  it('campo não obrigatório é marcado como opcional no próprio rótulo', () => {
    render(<Campo rotulo="Telefone" />);

    // Marcar o opcional, e não o obrigatório: na maioria dos formulários do
    // produto quase tudo é obrigatório, e asterisco em todo campo não informa.
    expect(screen.getByLabelText(/Telefone/)).toBeInTheDocument();
    expect(screen.getByText('(opcional)')).toBeInTheDocument();
  });

  it('dois campos na mesma tela não compartilham id', () => {
    render(
      <>
        <Campo rotulo="E-mail" type="email" required />
        <Campo rotulo="Senha" type="password" required />
      </>,
    );

    const email = screen.getByLabelText(/E-mail/);
    const senha = screen.getByLabelText(/Senha/);

    expect(email.id).not.toBe(senha.id);
  });

  /**
   * A `ref` existe para um consumidor só: o `focoInicial` do `Modal`, que
   * manda o foco para o primeiro campo quando o modal pede digitação. Ela
   * chega ao `<input>` pelo `...resto`, e é justamente por isso que precisa de
   * teste — quem enxugar o spread um dia não vai ver nada quebrar na tela, só
   * o foco de todo modal de formulário parar de pousar onde devia.
   */
  it('a ref chega ao input, que é o que o foco inicial de um modal precisa', () => {
    const alvo = createRef<HTMLInputElement>();
    render(<Campo ref={alvo} rotulo="Nome do projeto" required />);

    expect(alvo.current).toBe(screen.getByLabelText(/Nome do projeto/));

    alvo.current?.focus();
    expect(screen.getByLabelText(/Nome do projeto/)).toHaveFocus();
  });
});

describe('somente-leitura', () => {
  it('muda a superfície mas mantém o contraste do texto', () => {
    // Travado não é desabilitado: o valor de um campo somente-leitura é
    // exatamente o que a pessoa precisa conferir — o telefone de onde o link
    // veio, por exemplo. Recuar o texto para `muted` ali tornaria mais difícil
    // de ler justamente o que importa.
    render(<Campo rotulo="Telefone" defaultValue="+5531999998888" readOnly />);

    const campo = screen.getByLabelText('Telefone', { exact: false });
    expect(campo).toHaveAttribute('readonly');
    expect(campo.className).toContain('read-only:bg-mist');
    expect(campo.className).not.toContain('read-only:text-muted');
  });
});
