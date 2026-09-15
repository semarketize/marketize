import { cn } from '../cn';

export type TamanhoDeAvatar = 'sm' | 'md' | 'lg';

const TAMANHO: Record<TamanhoDeAvatar, string> = {
  sm: 'size-7 text-micro',
  md: 'size-9 text-apoio',
  lg: 'size-12 text-corpo',
};

/**
 * "Padaria Souza" -> "PS" · "Marketize" -> "M"
 *
 * Duas letras no máximo: três já não se leem no tamanho `sm`, e o avatar
 * deixaria de cumprir a única função que tem em lista, que é dar um alvo
 * visual estável para o olho voltar.
 */
export function iniciaisDe(nome: string): string {
  const palavras = nome.trim().split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return '';

  const primeira = palavras[0] ?? '';
  const ultima = palavras.length > 1 ? (palavras[palavras.length - 1] ?? '') : '';

  return `${primeira.charAt(0)}${ultima.charAt(0)}`.toUpperCase();
}

/**
 * Avatar — docs/design-system.md §1.5 e §1.10.
 *
 * Raio `midia`, e não `controle`: o §1.5 reserva o totalmente arredondado ao
 * que se aperta. Um avatar em círculo dentro de uma lista de contas convida ao
 * clique que ele não atende, e mistura a forma de "mídia" com a de "botão" —
 * que é exatamente a distinção que o sistema de raios existe para manter.
 *
 * Decorativo por padrão, como o `Icone`. Ele quase sempre aparece ao lado do
 * nome que representa; anunciá-lo faria o leitor de tela dizer "Padaria Souza"
 * duas vezes. `rotulo` existe para o caso raro em que ele aparece sozinho.
 */
export function Avatar({
  nome,
  src,
  tamanho = 'md',
  rotulo,
  className,
}: {
  /** Usado para as iniciais e, quando `src` existe, como texto alternativo. */
  nome: string;
  src?: string;
  tamanho?: TamanhoDeAvatar;
  /** Preencha só quando o avatar aparecer sem o nome ao lado. */
  rotulo?: string;
  className?: string;
}) {
  const caixa = cn(
    'inline-grid shrink-0 place-items-center overflow-hidden rounded-midia',
    'bg-signal-100 font-medium text-signal-800 select-none',
    TAMANHO[tamanho],
    className,
  );

  if (src !== undefined) {
    return (
      <span className={caixa}>
        {/*
          `<img>` e não `next/image`: o pacote não conhece o framework, e a foto
          vem de URL de conteúdo, que `next/image` exigiria declarar em
          configuração de domínio. Ver a mesma nota em `Miniatura.tsx`.
        */}
        <img
          src={src}
          alt={rotulo ?? ''}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={caixa}
      {...(rotulo === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': rotulo })}
    >
      {iniciaisDe(nome)}
    </span>
  );
}
