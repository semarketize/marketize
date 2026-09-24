'use client';

import { useId, type ReactNode } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Confirmar } from '../icones';

/**
 * Escolha única em cartões — docs/design-system.md §7 e §8.
 *
 * **Por que não `Seletor`.** O `<select>` esconde as opções atrás de um
 * clique, e isso é certo numa barra de filtros ou num formulário longo onde a
 * lista é acessório. Aqui a lista **é** a pergunta: num quiz de onboarding ou
 * num passo de assistente, ver as alternativas lado a lado é o que permite
 * comparar antes de decidir (§3, Hick). Esconder as três opções de "o que
 * conta como resultado" transformaria uma decisão em duas.
 *
 * **`<input type="radio">` de verdade, visualmente escondido.** Não é uma
 * `<div>` com `role="radiogroup"` montada à mão: o rádio nativo já traz o
 * agrupamento por `name`, a navegação por seta, o `Home`/`End`, o anúncio de
 * "2 de 4" e o comportamento de formulário. Reimplementar isso é como se
 * perde metade.
 *
 * `sr-only` em vez de `display: none` ou `opacity: 0`: escondido de verdade
 * tira o controle da ordem de tabulação e do leitor de tela; `sr-only` tira
 * só dos olhos.
 *
 * **O selecionado nunca é só a borda azul.** Cor não transmite estado sozinha
 * (§2) — vai junto o certo à direita, e é o `:checked` do rádio nativo que
 * governa os dois.
 */
export type OpcaoDeEscolha = {
  valor: string;
  rotulo: string;
  /** Uma linha explicando o que a escolha implica. */
  descricao?: string;
  /** Miniatura, ícone, selo. Fica à esquerda do rótulo. */
  visual?: ReactNode;
  desabilitada?: boolean;
};

export function GrupoDeOpcoes({
  rotulo,
  apoio,
  opcoes,
  valor,
  aoEscolher,
  erro,
  /** Duas colunas onde as opções são curtas e a comparação é visual. */
  colunas = 1,
  rotuloOculto = false,
  className,
}: {
  /** A pergunta. Vira a `<legend>` do `<fieldset>`. */
  rotulo: string;
  apoio?: string;
  opcoes: OpcaoDeEscolha[];
  valor: string;
  aoEscolher: (valor: string) => void;
  erro?: string | undefined;
  colunas?: 1 | 2;
  /**
   * Esconde a `<legend>` dos olhos, mantendo-a para o leitor de tela — mesmo
   * arranjo de `Campo`, `AreaDeTexto`, `Seletor` e `Interruptor`.
   *
   * Para quando a pergunta já é o cabeçalho da tela: no quiz de onboarding o
   * `<h1>` é a pergunta, e a legenda repetiria a frase logo abaixo. Remover a
   * legenda não é opção — é ela que une os rádios num grupo para quem ouve, e
   * sem ela o leitor anuncia cinco opções soltas.
   */
  rotuloOculto?: boolean;
  className?: string;
}) {
  const nome = useId();
  const idApoio = `${nome}-apoio`;
  const idErro = `${nome}-erro`;

  const descrito = [apoio !== undefined ? idApoio : null, erro !== undefined ? idErro : null]
    .filter(Boolean)
    .join(' ');

  return (
    // `<fieldset>` e `<legend>` porque o grupo tem um nome que vale para todas
    // as opções — sem eles, o leitor de tela anuncia quatro rádios soltos e a
    // pergunta que os une some.
    <fieldset
      className={cn('flex min-w-0 flex-col gap-3', className)}
      aria-describedby={descrito === '' ? undefined : descrito}
      aria-invalid={erro !== undefined || undefined}
    >
      <legend className={cn('text-apoio font-medium text-ink', rotuloOculto && 'sr-only')}>
        {rotulo}
      </legend>

      {apoio !== undefined ? (
        <p id={idApoio} className="text-apoio text-muted">
          {apoio}
        </p>
      ) : null}

      <div className={cn('grid gap-3', colunas === 2 && 'amplo:grid-cols-2')}>
        {opcoes.map((opcao) => {
          const escolhida = opcao.valor === valor;

          return (
            <label
              key={opcao.valor}
              className={cn(
                'group relative flex cursor-pointer items-start gap-3 rounded-container border p-4',
                'transition-colors duration-(--movimento-rapido) ease-out',
                escolhida
                  ? 'border-signal-600 bg-signal-50'
                  : 'border-line bg-paper hover:border-line-strong hover:bg-mist',
                opcao.desabilitada === true && 'cursor-not-allowed opacity-50',
                // O anel de foco pousa no rótulo inteiro, porque o rádio está
                // escondido: sem isto, quem navega por teclado não vê onde
                // está.
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal-600',
              )}
            >
              <input
                type="radio"
                name={nome}
                value={opcao.valor}
                checked={escolhida}
                disabled={opcao.desabilitada}
                onChange={() => aoEscolher(opcao.valor)}
                className="sr-only"
              />

              {opcao.visual !== undefined ? (
                <span className="shrink-0">{opcao.visual}</span>
              ) : null}

              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={cn('text-corpo', escolhida ? 'font-medium text-ink' : 'text-ink')}>
                  {opcao.rotulo}
                </span>
                {opcao.descricao !== undefined ? (
                  <span className="text-apoio text-muted">{opcao.descricao}</span>
                ) : null}
              </span>

              {/*
                O certo é a segunda pista, e ela existe porque a borda azul
                sozinha seria cor transmitindo estado (§2). `aria-hidden`
                porque quem ouve já recebe "marcado" do rádio nativo.
              */}
              <span
                aria-hidden
                className={cn(
                  'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border',
                  escolhida ? 'border-signal-600 bg-signal-600 text-paper' : 'border-line-strong',
                )}
              >
                {escolhida ? <Icone de={Confirmar} tamanho="inline" /> : null}
              </span>
            </label>
          );
        })}
      </div>

      {erro !== undefined ? (
        <p id={idErro} role="alert" className="text-apoio text-rejeitado">
          {erro}
        </p>
      ) : null}
    </fieldset>
  );
}
