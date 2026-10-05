import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Avancar } from '../icones';
import type { ComponenteDeLink } from './menu-tipos';

/**
 * Um atalho que não compete com os outros — o par leve do `CartaoDeAcesso`.
 *
 * **A forma codifica a importância.** Seis cartões idênticos não dizem o que
 * fazer primeiro: o caminho do dinheiro fica com a mesma presença da área de
 * aulas, e a tela deixa de ter hierarquia. Cartão para o que se **acompanha**,
 * linha para o que se **administra** — a mesma distinção que fez
 * `/configuracoes` existir como seção à parte.
 *
 * Linha e não cartão menor: tamanho diferente do mesmo objeto lê como erro de
 * alinhamento. Objetos diferentes leem como decisão.
 *
 * Empilhadas numa `<ul>` com borda só no contêiner: seis bordas viram grade,
 * e grade é o que esta forma existe para não ser.
 */
export function LinhaDeAcesso({
  rotulo,
  icone,
  href,
  Link,
  selo,
  className,
}: {
  rotulo: string;
  /** Do conjunto curado em `@marketize/ui/icones`, nunca de `lucide-react` direto (ADR-0008). */
  icone: LucideIcon;
  href: string;
  Link: ComponenteDeLink;
  /** Sinal de que há algo esperando. Texto, nunca só cor (§4). */
  selo?: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'alvo-de-toque flex items-center gap-3 px-5 py-3.5 text-corpo text-ink',
        'transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist foco-visivel',
        className,
      )}
    >
      {/*
        O ícone fica em `muted`, não em `signal-600` como no cartão. A cor de
        ação marca o que a tela quer que você faça; usá-la aqui devolveria a
        estes quatro o peso que a forma acabou de tirar.
      */}
      <Icone de={icone} tamanho="acao" className="shrink-0 text-muted" />
      {rotulo}
      {selo}
      <Icone de={Avancar} tamanho="acao" className="ml-auto shrink-0 text-muted" />
    </Link>
  );
}

/**
 * O contêiner das linhas.
 *
 * Existe como componente para a borda e a divisória ficarem num lugar só —
 * repetir `border-b last:border-b-0` em cada tela é onde uma delas diverge.
 */
export function ListaDeAcessos({
  rotulo,
  children,
  className,
}: {
  /** Nomeia o grupo para quem chega por leitor de tela. */
  rotulo: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <ul
      aria-label={rotulo}
      className={cn(
        'flex flex-col rounded-container border border-line bg-paper',
        '[&>li]:border-b [&>li]:border-line [&>li:last-child]:border-b-0',
        className,
      )}
    >
      {children}
    </ul>
  );
}
