'use client';

import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { cn } from '../cn';

export type PropsDeCampo = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  /**
   * Para quem precisa mandar o foco até aqui — o `focoInicial` do `Modal` é o
   * caso que motivou a prop.
   *
   * No React 19 `ref` é prop comum de componente de função, então ela viaja no
   * `...resto` até o `<input>` sem `forwardRef`. O que faltava era só o tipo:
   * sem esta linha o TypeScript recusa `ref` em quem chama, e um modal de
   * formulário fica sem como apontar o foco para o primeiro campo.
   */
  ref?: Ref<HTMLInputElement>;
  /** Obrigatório: "rótulo associado a todo campo de formulário" (§8, piso de qualidade). */
  rotulo: string;
  /** Texto de apoio, sempre visível — não é placeholder disfarçado de instrução. */
  apoio?: ReactNode;
  /**
   * Esconde o rótulo dos olhos, mantendo-o para o leitor de tela — mesmo
   * arranjo de `Seletor` e `Interruptor`.
   *
   * Existe para o caso em que **a pergunta já é o cabeçalho da tela**: no quiz
   * de onboarding o `<h1>` é "Como se chama seu negócio?", e repetir a frase
   * como rótulo do campo logo abaixo diz duas vezes a mesma coisa. Tirar o
   * rótulo não é opção — sem ele o campo fica anônimo para quem ouve, e o piso
   * de qualidade exige rótulo em todo campo de formulário.
   *
   * O texto de apoio continua visível: ele diz **por que** estamos
   * perguntando, que é outra informação.
   */
  rotuloOculto?: boolean;

  erro?: string | undefined;
  /**
   * Um controle ancorado na borda direita do campo, dentro dele.
   *
   * Existe para **um** caso: um botão que age sobre o próprio valor digitado —
   * hoje só o olho de revelar senha (`CampoDeSenha`). Não é encaixe para
   * ícone decorativo. O §1.9 já resolve isso: o rótulo diz "E-mail", e um
   * envelope ao lado não acrescenta informação nenhuma — só ocupa o espaço
   * onde o texto começa.
   *
   * A alternativa era `CampoDeSenha` remontar rótulo, apoio, erro e
   * `aria-describedby` por conta própria. Seriam quarenta linhas de fiação de
   * acessibilidade duplicada, e duplicada é como ela sai de sincronia: o dia
   * em que o `Campo` mudar a associação do erro, a senha fica para trás sem
   * que nada acuse.
   */
  acessorio?: ReactNode;
};

/**
 * docs/design-system.md §1.5 — raio de 12px porque é o que recebe texto.
 * §1.1 — borda em `line-strong`, o único cinza que cumpre os 3:1 da
 * WCAG 1.4.11 em todas as superfícies do sistema.
 */
export function Campo({
  rotulo,
  apoio,
  erro,
  acessorio,
  rotuloOculto = false,
  className,
  required,
  ...resto
}: PropsDeCampo) {
  const id = useId();
  const idApoio = `${id}-apoio`;
  const idErro = `${id}-erro`;

  const descrito = [apoio !== undefined ? idApoio : null, erro !== undefined ? idErro : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        className={cn('text-apoio font-medium text-ink', rotuloOculto && 'sr-only')}
      >
        {rotulo}
        {required === true ? null : <span className="ml-2 font-normal text-muted">(opcional)</span>}
      </label>

      {apoio !== undefined ? (
        <p id={idApoio} className="text-apoio text-muted">
          {apoio}
        </p>
      ) : null}

      {/*
        O invólucro é `relative` sempre, e não só quando há acessório: um
        contêiner que muda de posicionamento conforme a prop é um contêiner que
        se comporta diferente em duas telas pelo mesmo código. Sem acessório
        ele não custa nada e nada se move.
      */}
      <div className="relative">
        <input
          {...resto}
          id={id}
          required={required}
          aria-invalid={erro !== undefined || undefined}
          aria-describedby={descrito === '' ? undefined : descrito}
          className={cn(
            'h-11 w-full rounded-campo border bg-paper px-3 text-corpo text-ink',
            'placeholder:text-muted',
            'transition-colors duration-(--movimento-rapido) ease-out',
            'foco-visivel',
            'disabled:cursor-not-allowed disabled:bg-mist disabled:text-muted',
            // Somente-leitura **não** é desabilitado, e por isso não recebe o
            // mesmo tratamento. O valor de um campo travado continua
            // importando — é justamente o que a pessoa precisa conferir —,
            // então ele mantém o contraste cheio do `ink`. O que muda é a
            // superfície, que é o que diz "aqui não se digita" sem apagar o
            // que está escrito.
            'read-only:cursor-default read-only:bg-mist',
            erro !== undefined ? 'border-rejeitado' : 'border-line-strong',
            // O texto para antes do acessório em vez de correr por baixo dele.
            // Uma senha longa deslizando sob o botão do olho é ilegível
            // exatamente no momento em que a pessoa pediu para ver.
            acessorio !== undefined && 'pr-11',
            className,
          )}
        />

        {acessorio !== undefined ? (
          <span className="absolute inset-y-0 right-1 flex items-center">{acessorio}</span>
        ) : null}
      </div>

      {/* Erro carrega texto e não só a borda vermelha: cor nunca transmite
          estado sozinha (§4, WCAG 1.4.1). */}
      {erro !== undefined ? (
        <p id={idErro} className="text-apoio text-rejeitado">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
