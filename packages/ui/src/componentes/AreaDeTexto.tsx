'use client';

import { useId, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react';
import { cn } from '../cn';

export type PropsDeAreaDeTexto = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  /**
   * Para quem precisa mandar o foco até aqui — o `focoInicial` do `Modal` é o
   * caso que motivou, igual ao de `Campo`.
   *
   * No React 19 `ref` é prop comum de componente de função, então ela viaja no
   * `...resto` até o `<textarea>` sem `forwardRef`. O que faltava era só o
   * tipo: sem esta linha o TypeScript recusa `ref` em quem chama, e um modal
   * cujo único campo é um parágrafo fica sem como apontar o foco para ele.
   */
  ref?: Ref<HTMLTextAreaElement>;
  /** Obrigatório: "rótulo associado a todo campo de formulário" (§8). */
  rotulo: string;
  apoio?: ReactNode;
  /**
   * Esconde o rótulo dos olhos, mantendo-o para o leitor de tela — mesmo
   * arranjo de `Campo`, `Seletor` e `Interruptor`. Para quando a pergunta já
   * é o cabeçalho da tela, como no quiz de onboarding.
   */
  rotuloOculto?: boolean;
  erro?: string | undefined;
  /** Mostra "132 de 600" abaixo. Só onde o limite é real — contador sem limite é ruído. */
  limite?: number;
  /** Quantos caracteres já foram escritos. O componente é controlado por quem chama. */
  escrito?: number;
};

/**
 * Campo de texto longo — docs/design-system.md §1.5 e §4.
 *
 * Existe separado do `Campo` porque o comportamento diverge em três pontos que
 * importam: altura mínima, redimensionamento e contagem de caracteres. Forçar
 * os dois no mesmo componente encheria a API de props que metade dos usos
 * ignora.
 *
 * `resize-y` e não `resize`: horizontal quebraria a medida de leitura de 65
 * caracteres do §1.4 sem que a pessoa perceba que foi ela quem quebrou.
 *
 * É aqui que o cliente escreve o pedido dele com as próprias palavras — o §5
 * diz que ele não precisa saber o nome técnico de nada. Então o campo é
 * generoso de propósito: um caixa de duas linhas convida a resposta telegráfica
 * e o agente recebe menos contexto.
 */
export function AreaDeTexto({
  rotulo,
  apoio,
  erro,
  limite,
  escrito,
  rotuloOculto = false,
  className,
  required,
  rows = 5,
  ...resto
}: PropsDeAreaDeTexto) {
  const id = useId();
  const idApoio = `${id}-apoio`;
  const idErro = `${id}-erro`;
  const idContagem = `${id}-contagem`;

  const descrito = [
    apoio !== undefined ? idApoio : null,
    limite !== undefined ? idContagem : null,
    erro !== undefined ? idErro : null,
  ]
    .filter(Boolean)
    .join(' ');

  const excedeu = limite !== undefined && escrito !== undefined && escrito > limite;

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

      <textarea
        {...resto}
        id={id}
        rows={rows}
        required={required}
        aria-invalid={erro !== undefined || excedeu || undefined}
        aria-describedby={descrito === '' ? undefined : descrito}
        className={cn(
          'w-full resize-y rounded-campo border bg-paper px-3 py-2.5 text-corpo text-ink',
          'placeholder:text-muted',
          'transition-colors duration-(--movimento-rapido) ease-out',
          'foco-visivel',
          'disabled:cursor-not-allowed disabled:bg-mist disabled:text-muted',
          erro !== undefined || excedeu ? 'border-rejeitado' : 'border-line-strong',
          className,
        )}
      />

      {limite !== undefined && escrito !== undefined ? (
        <p
          id={idContagem}
          // `aria-live="polite"` e não `assertive`: a contagem não pode
          // interromper a digitação a cada tecla.
          aria-live="polite"
          className={cn(
            'text-right text-micro tabular-nums',
            excedeu ? 'text-rejeitado' : 'text-muted',
          )}
        >
          {escrito} de {limite}
        </p>
      ) : null}

      {erro !== undefined ? (
        <p id={idErro} className="text-apoio text-rejeitado">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
