/**
 * O §8 do design system diz: "rótulo associado a todo campo de formulário".
 * Associação é coisa que quebra em silêncio — o campo continua aparecendo,
 * só deixa de ser anunciado. Só teste pega.
 */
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
});
