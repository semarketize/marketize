import { useId } from 'react';
import { cn } from '../cn';

/**
 * Interruptor — docs/design-system.md §1.3 e §4.
 *
 * `role="switch"` com `aria-checked`, não uma caixa estilizada: o leitor de
 * tela anuncia "ativado"/"desativado" em vez de "marcado", que é a diferença
 * entre "isto está ligado agora" e "isto será enviado quando eu salvar". Num
 * painel de autonomia de agente, confundir os dois é caro.
 *
 * O estado aparece **em texto**, ao lado, sempre. A posição do botão e a cor
 * são as duas pistas que falham juntas para quem não distingue verde de
 * cinza — e este é o controle que decide se um agente altera a campanha de
 * alguém sozinho (ADR-0006).
 *
 * Sem alternância otimista: quem chama decide o que fazer enquanto a mudança
 * não confirmou. O componente é controlado de propósito.
 */
export function Interruptor({
  rotulo,
  descricao,
  ligado,
  aoAlternar,
  desabilitado = false,
  textoLigado = 'Ativado',
  textoDesligado = 'Desativado',
  rotuloOculto = false,
  className,
}: {
  rotulo: string;
  descricao?: string;
  ligado: boolean;
  aoAlternar: (proximo: boolean) => void;
  desabilitado?: boolean;
  textoLigado?: string;
  textoDesligado?: string;
  /**
   * Esconde o rótulo visualmente, mantendo-o para o leitor de tela — mesmo
   * arranjo do `Seletor`.
   *
   * Existe para **um** caso: o interruptor dentro de uma célula de tabela,
   * onde o cabeçalho da coluna já nomeia o controle e o rótulo por extenso
   * ("Manter «Pão na chapa — bairro Savassi» no ar") ocuparia três linhas e
   * dominaria a coluna. Fora de tabela o rótulo fica visível, porque ali é
   * ele quem diz o que a chave liga.
   */
  rotuloOculto?: boolean;
  className?: string;
}) {
  const idDoRotulo = useId();
  const idDaDescricao = useId();

  return (
    <div
      className={cn(
        'flex items-start gap-4',
        rotuloOculto ? 'justify-end' : 'justify-between',
        className,
      )}
    >
      <div className={cn('flex max-w-[62ch] flex-col gap-1', rotuloOculto && 'sr-only')}>
        <span id={idDoRotulo} className="text-corpo font-medium text-ink">
          {rotulo}
        </span>
        {descricao !== undefined ? (
          <span id={idDaDescricao} className="text-apoio text-muted">
            {descricao}
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span
          className={cn('text-apoio tabular-nums', ligado ? 'text-ink' : 'text-muted')}
          aria-hidden
        >
          {ligado ? textoLigado : textoDesligado}
        </span>

        <button
          type="button"
          role="switch"
          aria-checked={ligado}
          aria-labelledby={idDoRotulo}
          aria-describedby={descricao !== undefined ? idDaDescricao : undefined}
          disabled={desabilitado}
          onClick={() => aoAlternar(!ligado)}
          className={cn(
            'alvo-de-toque relative inline-flex h-6 w-10 shrink-0 items-center rounded-controle',
            'transition-colors duration-(--movimento-rapido) ease-out',
            'foco-visivel',
            ligado ? 'bg-signal-600' : 'bg-line-strong',
            'disabled:cursor-not-allowed disabled:bg-line',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'size-4 rounded-controle bg-paper',
              'transition-transform duration-(--movimento-rapido) ease-out',
              ligado ? 'translate-x-5' : 'translate-x-1',
            )}
          />
        </button>
      </div>
    </div>
  );
}
