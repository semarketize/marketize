'use client';

import { useId } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Confirmar } from '../icones';

/**
 * Caixa de seleção — docs/design-system.md §1.3 e §7.
 *
 * **Por que não `Interruptor`.** O interruptor anuncia "ativado"/"desativado"
 * e significa *isto está ligado agora*: a chave que pausa uma campanha muda o
 * mundo no instante do clique. A caixa anuncia "marcado" e significa *isto
 * faz parte de um conjunto*. Escolher quais colunas aparecem numa tabela é a
 * segunda coisa, não a primeira — e cinco interruptores empilhados num painel
 * pequeno sugerem cinco ligamentos independentes em vez de uma lista.
 *
 * **Por que não `GrupoDeOpcoes`.** Aquele é escolha única em cartões grandes,
 * feito para o passo de um assistente onde comparar as alternativas *é* a
 * pergunta. Aqui a pessoa marca quantas quiser, e o controle é de passagem.
 *
 * **`<input type="checkbox">` de verdade, escondido com `sr-only`.** Mesmo
 * arranjo do `GrupoDeOpcoes` e pelo mesmo motivo: o controle nativo já traz
 * espaço para alternar, participação em formulário, o anúncio de "marcado" e
 * o `indeterminate` se um dia for preciso. `sr-only` tira dos olhos sem tirar
 * da ordem de tabulação, ao contrário de `display: none`.
 *
 * **O marcado não é só a cor.** Vai junto o certo dentro da caixa — cor não
 * transmite estado sozinha (§2), e uma caixa azul vazia e uma cinza vazia são
 * indistinguíveis para quem não separa as duas.
 */
export function Caixa({
  rotulo,
  descricao,
  marcado,
  aoMarcar,
  desabilitado = false,
  className,
}: {
  rotulo: string;
  descricao?: string;
  marcado: boolean;
  aoMarcar: (proximo: boolean) => void;
  /**
   * Usado para a coluna que a tabela não pode perder — o nome da campanha.
   * Aparece marcada e travada, em vez de sumir da lista: uma opção ausente
   * faz a pessoa procurar o que não existe, e uma opção travada responde
   * "esta não sai" sem que ela precise tentar.
   */
  desabilitado?: boolean;
  className?: string;
}) {
  const idDaDescricao = useId();

  return (
    <label
      className={cn(
        'group flex items-start gap-3 rounded-campo px-2 py-2',
        'transition-colors duration-(--movimento-rapido) ease-out',
        desabilitado ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-mist',
        // O anel pousa no rótulo inteiro porque a caixa nativa está escondida.
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal-600',
        className,
      )}
    >
      <input
        type="checkbox"
        checked={marcado}
        disabled={desabilitado}
        onChange={(evento) => aoMarcar(evento.currentTarget.checked)}
        aria-describedby={descricao !== undefined ? idDaDescricao : undefined}
        className="sr-only"
      />

      <span
        aria-hidden
        className={cn(
          // `rounded-midia` (8px), o menor raio não-nulo da escala, e não o
          // `rounded-campo` que os outros campos usam: 12px num quadrado de
          // 20px renderiza um círculo, e círculo é a forma do rádio no
          // `GrupoDeOpcoes`. Duas formas iguais para dois controles que
          // significam coisas diferentes é o oposto do que o §1.5 pede da
          // forma.
          'mt-px grid size-5 shrink-0 place-items-center rounded-midia border',
          'transition-colors duration-(--movimento-rapido) ease-out',
          marcado ? 'border-signal-600 bg-signal-600 text-paper' : 'border-line-strong bg-paper',
        )}
      >
        {marcado ? <Icone de={Confirmar} tamanho="inline" /> : null}
      </span>

      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-corpo text-ink">{rotulo}</span>
        {descricao !== undefined ? (
          <span id={idDaDescricao} className="text-apoio text-muted">
            {descricao}
          </span>
        ) : null}
      </span>
    </label>
  );
}
