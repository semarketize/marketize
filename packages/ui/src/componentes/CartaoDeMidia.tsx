import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Miniatura, type ProporcaoDeMidia } from './Miniatura';
import type { ComponenteDeLink } from './menu-tipos';

/**
 * Cartão com miniatura — docs/design-system.md §1.10 e §1.11.
 *
 * A peça que faltava para as telas pararem de ser parágrafos. Um card de
 * criativo, de aula ou de conta precisa mostrar a coisa antes de descrevê-la;
 * hoje `/negocio` tem um card chamado "Criativos" que fala de fotos e vídeos e
 * não mostra nenhuma.
 *
 * Sem sombra (§1.7): a separação é por borda `line`, como em todo card daqui.
 *
 * Quando recebe `href` e `Link`, o cartão inteiro vira alvo — o título carrega
 * o link de verdade e um pseudo-elemento estica a área clicável até a borda.
 * É o oposto de pôr `onClick` na `<div>`: o alvo cresce sem que o cartão deixe
 * de ser um link navegável por teclado, anunciado uma vez só.
 */
export function CartaoDeMidia({
  titulo,
  descricao,
  imagem,
  alt,
  proporcao = 'quadrado',
  carregando = false,
  selo,
  rodape,
  href,
  Link,
  className,
}: {
  titulo: string;
  descricao?: string;
  imagem?: string;
  alt?: string;
  proporcao?: ProporcaoDeMidia;
  carregando?: boolean;
  /** Um `Selo` de estado, acima do título. */
  selo?: ReactNode;
  /** Métrica, data, ação secundária. */
  rodape?: ReactNode;
  href?: string;
  Link?: ComponenteDeLink;
  className?: string;
}) {
  const navegavel = href !== undefined && Link !== undefined;

  return (
    <article
      className={cn(
        'group relative flex flex-col gap-3 rounded-container border border-line bg-paper p-3',
        'transition-colors duration-(--movimento-rapido) ease-out',
        navegavel && 'hover:border-line-strong focus-within:border-signal-600',
        className,
      )}
    >
      {imagem !== undefined && alt !== undefined ? (
        <Miniatura src={imagem} alt={alt} proporcao={proporcao} carregando={carregando} />
      ) : (
        <Miniatura proporcao={proporcao} carregando={carregando} />
      )}

      <div className="flex flex-col gap-1 px-1 pb-1">
        {selo}
        <h3 className="text-titulo-de-card font-medium text-ink">
          {navegavel ? (
            <Link
              href={href}
              className={cn(
                // Afastado pelo mesmo motivo do CartaoDeAcao: o alvo é o
                // cartão inteiro, esticado pelo `::before` logo abaixo.
                'rounded-campo foco-visivel [--foco-offset-local:4px]',
                // Estica o alvo até as bordas do cartão sem duplicar o link.
                'before:absolute before:inset-0 before:rounded-container before:content-[""]',
              )}
            >
              {titulo}
            </Link>
          ) : (
            titulo
          )}
        </h3>
        {descricao !== undefined ? <p className="text-apoio text-muted">{descricao}</p> : null}
        {/*
          `relative z-10` porque o alvo esticado do título cobre o cartão
          inteiro: sem isto, um botão no rodapé ficaria embaixo dele e o clique
          navegaria em vez de acionar.
        */}
        {rodape !== undefined ? <div className="relative z-10 mt-2">{rodape}</div> : null}
      </div>
    </article>
  );
}
