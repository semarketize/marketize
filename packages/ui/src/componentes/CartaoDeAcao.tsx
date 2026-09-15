import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Avancar } from '../icones';
import type { LucideIcon } from '../icones';
import type { ComponenteDeLink } from './menu-tipos';

/**
 * Cartão de ação — docs/design-system.md §1.11.
 *
 * Diferente do `CartaoDeMidia`: ali a miniatura **é** o conteúdo (um criativo,
 * uma capa de aula); aqui o visual é um ícone e o conteúdo é o convite. Um
 * serviu para o outro renderizaria uma caixa de imagem vazia em metade dos
 * usos.
 *
 * O cartão inteiro é alvo, pelo mesmo mecanismo do `CartaoDeMidia`: o título
 * carrega o link de verdade e um pseudo-elemento estica a área até a borda —
 * o alvo cresce sem que o cartão deixe de ser um link navegável, anunciado uma
 * vez só.
 *
 * A seta desliza no hover. É a única decoração aqui e ela informa: diz para
 * que lado a pessoa vai. Sem sombra — card não tem (§1.7).
 */
export function CartaoDeAcao({
  titulo,
  descricao,
  icone,
  href,
  Link,
  selo,
  destaque = false,
  className,
}: {
  titulo: string;
  descricao: string;
  icone: LucideIcon;
  href: string;
  Link: ComponenteDeLink;
  /** Um `Selo` de estado, quando a ação tem situação própria. */
  selo?: ReactNode;
  /**
   * Marca o cartão como o próximo passo.
   *
   * Só **um** por tela: o §3 (Von Restorff) só funciona com um item isolado, e
   * dois destaques na mesma tela cancelam os dois.
   */
  destaque?: boolean;
  className?: string;
}) {
  return (
    <article
      className={cn(
        'group relative flex flex-col gap-3 rounded-container border p-5',
        'transition-colors duration-(--movimento-rapido) ease-out',
        destaque
          ? 'border-signal-200 bg-signal-50 hover:border-signal-600'
          : 'border-line bg-paper hover:border-line-strong hover:bg-mist',
        'focus-within:border-signal-600',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <Icone
          de={icone}
          tamanho="destaque"
          className={destaque ? 'text-signal-600' : 'text-ink'}
        />
        {selo}
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="text-titulo-de-card font-medium text-ink">
          <Link
            href={href}
            className={cn(
              // O anel se afasta porque o alvo real é o cartão inteiro,
              // esticado pelo `::before` abaixo — colado no texto, ele
              // contornaria o título em vez do que se aperta.
              'rounded-campo foco-visivel [--foco-offset-local:4px]',
              'before:absolute before:inset-0 before:rounded-container before:content-[""]',
            )}
          >
            {titulo}
          </Link>
        </h3>
        <p className="max-w-[44ch] text-apoio text-muted">{descricao}</p>
      </div>

      <Icone
        de={Avancar}
        tamanho="acao"
        className={cn(
          'mt-auto text-muted transition-transform duration-(--movimento-rapido) ease-out',
          'group-hover:translate-x-1',
        )}
      />
    </article>
  );
}
