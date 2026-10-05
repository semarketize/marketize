import { cn } from '../cn';
import { Icone } from './Icone';
import { Voltar } from '../icones';
import type { ComponenteDeLink } from './menu-tipos';

/**
 * A volta nomeada no alto do conteúdo — fluxo-e-navegacao.md §5.1.
 *
 * **Migalha, não seta solta:** dizer *para onde* volta é o que a seta sozinha
 * não faz. Uma seta sem rótulo obriga a pessoa a lembrar de onde veio, e quem
 * chegou por um link do agente não veio de lugar nenhum.
 *
 * Existia copiada em treze telas com a mesma linha de classes, e o ADR-0016
 * ia levar a dezenove: sem barra de navegação, esta é a **única** âncora de
 * volta do app do cliente. Treze cópias de um elemento decorativo é dívida;
 * treze cópias do único caminho de volta é um lugar onde uma delas diverge e
 * ninguém percebe.
 *
 * O `Link` entra por injeção, como no resto do `packages/ui`: o pacote não
 * conhece o framework.
 */
export function VoltarPara({
  href,
  children,
  Link,
  className,
}: {
  href: string;
  /** Para onde se volta, por extenso: "Início", "Meu negócio", "Gerenciador de anúncios". */
  children: string;
  Link: ComponenteDeLink;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex w-fit items-center gap-2 text-apoio text-muted',
        'transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel',
        className,
      )}
    >
      <Icone de={Voltar} tamanho="acao" />
      {children}
    </Link>
  );
}
