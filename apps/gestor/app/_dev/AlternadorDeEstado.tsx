'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@marketize/ui';
import { ESTADOS, ROTULO_DO_ESTADO, type EstadoDaTela } from './estado';

/**
 * Barra de desenvolvimento para trocar o estado da tela.
 *
 * Fica no topo do conteúdo, não flutuando: um controle sobreposto cobriria
 * justamente o canto onde mora a ação primária da página, que é uma das coisas
 * que se está avaliando. Ela some inteira em produção.
 *
 * São links, não botões: o estado mora na URL, então navegar é a operação
 * correta — e assim cada estado tem endereço próprio para compartilhar.
 */
export function AlternadorDeEstado() {
  const caminho = usePathname();
  const params = useSearchParams();
  const atual = (params.get('estado') ?? 'cheio') as EstadoDaTela;

  return (
    <div className="mb-8 flex flex-wrap items-center gap-2 rounded-campo border border-dashed border-line-strong bg-paper px-3 py-2">
      <span className="text-micro text-muted">Estado da tela</span>

      {ESTADOS.map((estado) => {
        const ativo = estado === atual;

        return (
          <Link
            key={estado}
            href={`${caminho}?estado=${estado}`}
            {...(ativo ? { 'aria-current': 'page' as const } : {})}
            className={cn(
              'rounded-controle px-2.5 py-1 text-micro',
              'transition-colors duration-(--movimento-rapido) ease-out',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
              ativo ? 'bg-signal-600 font-medium text-paper' : 'text-muted hover:bg-mist',
            )}
          >
            {ROTULO_DO_ESTADO[estado]}
          </Link>
        );
      })}

      <span className="ml-auto text-micro text-muted">Só em desenvolvimento</span>
    </div>
  );
}

/** Envelope que some em produção, para as páginas não repetirem a checagem. */
export function BarraDeDesenvolvimento() {
  if (process.env.NODE_ENV === 'production') return null;
  return <AlternadorDeEstado />;
}
