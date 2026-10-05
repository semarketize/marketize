import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../cn';
import { Icone } from './Icone';
import type { ComponenteDeLink } from './menu-tipos';

/**
 * Um atalho para uma rota, como cartão — ADR-0016 §1.
 *
 * Existe porque o portal do cliente perdeu o menu lateral. O que era item de
 * barra virou cartão numa faixa da `/`, e a diferença não é só de posição:
 *
 * **Item de menu não se lê, se reconhece.** A §5.1 antiga baixou o menu para
 * 13px por isso — a pessoa mira um alvo que já sabe onde fica, todo dia. Um
 * cartão de acesso é o contrário: ele aparece uma vez, para alguém que chegou
 * por link e talvez não saiba o que existe. Então ele usa o corpo em 15px,
 * ganha uma linha de apoio que o item de menu não tinha, e tem área de toque
 * de cartão em vez de linha.
 *
 * **O ícone nunca vem só.** É o invariante do §4 (WCAG 1.4.1) e aqui ele é
 * natural: o rótulo é o conteúdo, o ícone é reforço.
 *
 * O título carrega o link e o `::before` estica o alvo até as bordas — mesmo
 * padrão do `CartaoDeMidia`. Um `<div onClick>` em volta daria o mesmo alvo e
 * nenhuma navegação por teclado.
 */
export function CartaoDeAcesso({
  rotulo,
  apoio,
  icone,
  href,
  Link,
  selo,
  className,
}: {
  rotulo: string;
  /** Uma linha sobre o que a pessoa resolve ali. Sem isto o cartão é um item de menu grande. */
  apoio?: string;
  /** Do conjunto curado em `@marketize/ui/icones`, nunca de `lucide-react` direto (ADR-0008). */
  icone: LucideIcon;
  href: string;
  Link: ComponenteDeLink;
  /**
   * Sinal de que há algo esperando — "2 pendentes".
   *
   * Texto, não ponto colorido: cor sozinha não transmite estado (§4), e um
   * número diz quanto, que é a informação que faz alguém decidir entrar.
   */
  selo?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative flex items-start gap-4 rounded-container border border-line bg-paper p-5',
        'transition-colors duration-(--movimento-rapido) ease-out',
        'hover:border-line-strong hover:bg-mist focus-within:border-signal-600',
        className,
      )}
    >
      {/*
        O ícone não encolhe nem cresce com o texto: alinhado ao topo da
        primeira linha, para um apoio de duas linhas não arrastar o símbolo
        para o meio do cartão.
      */}
      <Icone de={icone} tamanho="destaque" className="mt-0.5 shrink-0 text-signal-600" />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-corpo font-medium text-ink">
            <Link
              href={href}
              className={cn(
                'rounded-campo foco-visivel [--foco-offset-local:4px]',
                'before:absolute before:inset-0 before:rounded-container before:content-[""]',
              )}
            >
              {rotulo}
            </Link>
          </h3>

          {selo}
        </div>

        {apoio !== undefined ? <p className="mt-1 text-apoio text-muted">{apoio}</p> : null}
      </div>
    </div>
  );
}
