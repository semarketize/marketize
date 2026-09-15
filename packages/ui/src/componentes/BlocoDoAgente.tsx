import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Automatico } from '../icones';

export type Agente = 'Estrategista' | 'Gestor de Mídia';

/** `documento` é a saída de página inteira; `compacto`, a resposta dentro de um card. */
export type VarianteDoBloco = 'documento' | 'compacto';

/**
 * Atribuição de IA — docs/design-system.md §4 e ADR-0005, decisão 3
 * (emendada em 11/09/2026).
 *
 * **Três sinais redundantes, e os três são obrigatórios:**
 *
 *   1. superfície `signal-50`,
 *   2. ícone de atribuição,
 *   3. rótulo textual nomeando quem gerou.
 *
 * O ADR explica por que não basta a cor: o azul virou a cor de ação em toda a
 * interface, e informação transmitida só por cor viola a WCAG 1.4.1. "Saber o
 * que veio da máquina é requisito de confiança, não detalhe estético" — num
 * produto que pede para alguém entregar verba de anúncio a um agente, essa é a
 * frase que sustenta o resto.
 *
 * **O que mudou na emenda.** O segundo sinal era um filete `signal-600` de 2px
 * à esquerda. Ele cumpria a redundância e lia mal: uma borda pesada num lado
 * só parece sombra cortada, e dentro de um card vira caixa-dentro-de-caixa. O
 * ícone ocupa o mesmo papel — é forma, não cor, então sobrevive ao daltonismo
 * e à impressão em preto e branco — sem desenhar uma aresta que não delimita
 * nada. O `documento` ganhou borda inteira em `signal-200`, que é o token que
 * o §1.2 reserva exatamente a borda em superfície tingida.
 *
 * O rótulo continua não sendo opcional e não há variante sem atribuição: um
 * bloco de agente sem ela seria o produto mentindo sobre a própria natureza.
 *
 * O texto vai em `ink`, nunca em `muted`: `muted` sobre `signal-50` dá 4,38:1
 * e reprova a 1.4.3 — limite registrado em `test/contraste.test.ts`.
 */
export function BlocoDoAgente({
  agente,
  quando,
  acoes,
  variante = 'documento',
  children,
  className,
}: {
  agente: Agente;
  /** "há 2 horas", "10/09/2026 14:22". Já formatado pelo domínio. */
  quando?: string;
  /** Aprovar, pedir ajuste. A ação sobre o que o agente propôs. */
  acoes?: ReactNode;
  /**
   * `compacto` para quando o bloco já vive dentro de um `Card` — sem borda e
   * com raio de campo, para não empilhar duas molduras na mesma caixa.
   */
  variante?: VarianteDoBloco;
  children: ReactNode;
  className?: string;
}) {
  const documento = variante === 'documento';

  return (
    <article
      className={cn(
        // Sinal 1: a superfície tingida, nas duas variantes.
        'bg-signal-50',
        documento ? 'rounded-container border border-signal-200 p-6' : 'rounded-campo p-4',
        className,
      )}
    >
      {/* Sinais 2 e 3: o ícone é forma, o rótulo é o que sobrevive a tudo. */}
      <p
        className={cn(
          'flex flex-wrap items-center gap-2 font-medium text-signal-800',
          documento ? 'text-micro' : 'text-apoio',
        )}
      >
        <Icone de={Automatico} tamanho="inline" />
        Gerado pelo {agente}
        {quando !== undefined ? <span className="font-normal">· {quando}</span> : null}
      </p>

      <div className={cn('max-w-[68ch] text-corpo text-ink', documento ? 'mt-4' : 'mt-2')}>
        {children}
      </div>

      {acoes !== undefined ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">{acoes}</div>
      ) : null}
    </article>
  );
}

/**
 * A resposta escrita por uma pessoa da equipe.
 *
 * Existe porque a versão anterior usava o bloco de agente para as duas coisas,
 * e isso atribuía a uma máquina o que alguém escreveu à mão — o inverso exato
 * do que o §4 existe para garantir. Atribuição errada é pior que atribuição
 * ausente: ela afirma algo falso sobre quem decidiu.
 *
 * Nenhum sinal de IA aqui: superfície neutra, sem ícone de agente, e o rótulo
 * nomeia a equipe.
 */
export function BlocoDaEquipe({
  quando,
  children,
  className,
}: {
  quando?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={cn('rounded-campo bg-mist p-4', className)}>
      <p className="flex flex-wrap items-center gap-2 text-apoio font-medium text-ink">
        Resposta da equipe
        {quando !== undefined ? <span className="font-normal text-muted">· {quando}</span> : null}
      </p>

      <div className="mt-2 max-w-[68ch] text-corpo text-ink">{children}</div>
    </article>
  );
}
