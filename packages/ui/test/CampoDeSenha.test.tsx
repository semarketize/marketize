import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CampoDeSenha } from '../src/componentes/CampoDeSenha';

describe('CampoDeSenha', () => {
  // `required` em todos: é como o campo aparece de verdade. Sem ele o `Campo`
  // acrescenta " (opcional)" ao rótulo, e o teste passaria a procurar por um
  // nome que a tela nunca mostra.
  it('começa oculto — revelar é escolha de quem digita', () => {
    render(<CampoDeSenha rotulo="Senha" name="senha" required />);

    // `getByLabelText` e não `getByRole`: um input `type="password"` não tem
    // papel ARIA, então `textbox` não o encontra. O rótulo é o que a pessoa
    // usa para achar o campo, e é por ele que o teste procura também.
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Mostrar senha' })).toBeInTheDocument();
  });

  it('o olho troca o tipo do campo, e o valor digitado sobrevive à troca', async () => {
    const pessoa = userEvent.setup();
    render(<CampoDeSenha rotulo="Senha" name="senha" required />);

    await pessoa.type(screen.getByLabelText('Senha'), 'boteco-do-ze');
    await pessoa.click(screen.getByRole('button', { name: 'Mostrar senha' }));

    const campo = screen.getByLabelText('Senha');
    expect(campo).toHaveAttribute('type', 'text');
    // O `type` muda no mesmo elemento em vez de trocar de elemento. Se o React
    // remontasse o input, o que a pessoa digitou sumiria ao pedir para ver.
    expect(campo).toHaveValue('boteco-do-ze');
  });

  /**
   * O nome anuncia a ação, e por isso ele inverte. Um botão que continua
   * dizendo "Mostrar senha" com a senha já à mostra manda a pessoa clicar de
   * novo para conseguir o que já tem.
   */
  it('o nome do botão diz a próxima ação, não o estado atual', async () => {
    const pessoa = userEvent.setup();
    render(<CampoDeSenha rotulo="Senha" name="senha" required />);

    await pessoa.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    const botao = screen.getByRole('button', { name: 'Ocultar senha' });

    // Sem `aria-pressed` junto do rótulo que troca: os dois somados anunciam
    // "Ocultar senha, pressionado", que diz duas coisas contraditórias.
    expect(botao).not.toHaveAttribute('aria-pressed');

    await pessoa.click(botao);
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
  });

  it('o botão não envia o formulário em que vive', () => {
    render(<CampoDeSenha rotulo="Senha" name="senha" required />);

    // Sem `type="button"` explícito, um `<button>` dentro de `<form>` é
    // submit: pedir para ver a senha tentaria entrar.
    expect(screen.getByRole('button', { name: 'Mostrar senha' })).toHaveAttribute('type', 'button');
  });

  it('continua sendo um Campo — rótulo, erro e apoio seguem associados', () => {
    render(
      <CampoDeSenha
        rotulo="Senha"
        name="senha"
        required
        apoio="Mínimo de 8 caracteres"
        erro="Senha muito curta"
      />,
    );

    const campo = screen.getByLabelText('Senha');
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(campo).toHaveAccessibleDescription('Mínimo de 8 caracteres Senha muito curta');
  });
});
