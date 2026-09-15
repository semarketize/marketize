import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Aprovado, Pendente } from '../icones';

export type EstadoDoRequisito = 'pendente' | 'cumprido' | 'em_analise';

/**
 * Requisito de ativação — ADR-0007 §4 e fluxo-e-navegacao.md §7.
 *
 * "Ativação é painel de **três requisitos paralelos**, não wizard." A
 * diferença decide o gargalo dos 40%: um wizard impõe ordem onde não há
 * dependência, e trava a pessoa no passo mais difícil — conectar a conta de
 * anúncios — enquanto ela poderia ter adiantado os outros dois. Paralelizar
 * criativo e conexão é o quinto ataque listado no §7.
 *
 * Por isso cada requisito é uma linha independente, com estado e ação
 * próprios, e nenhum aparece desabilitado por causa de outro.
 *
 * Estado por ícone, cor **e** texto (§1.3) — e o texto é o que sobra quando a
 * pessoa imprime a tela ou não distingue as cores.
 *
 * **Renderiza um `<li>`, então precisa de um `<ol>` em volta.** A lista fica
 * com quem chama porque só ele sabe quantos requisitos existem; um `<li>` sem
 * lista é HTML inválido e o leitor de tela para de anunciar "3 itens", que é
 * metade do que a tela comunica.
 */
export function Requisito({
  numero,
  titulo,
  descricao,
  estado,
  acao,
  detalhe,
  className,
}: {
  /** Posição na lista, não ordem de execução — eles são paralelos. */
  numero: number;
  titulo: string;
  descricao: string;
  estado: EstadoDoRequisito;
  acao?: ReactNode;
  /** Conteúdo extra quando o requisito está aberto: uma galeria, um aviso. */
  detalhe?: ReactNode;
  className?: string;
}) {
  const cumprido = estado === 'cumprido';
  const emAnalise = estado === 'em_analise';

  return (
    <li
      className={cn(
        'flex flex-col gap-4 border-b border-line py-6 first:pt-0 last:border-b-0 last:pb-0',
        className,
      )}
    >
      <div className="flex flex-wrap items-start gap-4">
        <span
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-controle text-apoio font-medium tabular-nums',
            cumprido
              ? 'bg-aprovado text-paper'
              : emAnalise
                ? 'bg-pendente text-paper'
                : 'border border-line-strong text-muted',
          )}
        >
          {cumprido ? (
            <Icone de={Aprovado} tamanho="acao" rotulo="Cumprido" />
          ) : emAnalise ? (
            <Icone de={Pendente} tamanho="acao" rotulo="Em análise" />
          ) : (
            <span aria-hidden>{numero}</span>
          )}
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="text-titulo-de-card font-medium text-ink">{titulo}</h3>

            {/* O estado em texto, ao lado do título. Nunca só o ícone colorido. */}
            <span
              className={cn(
                'text-apoio',
                cumprido ? 'text-aprovado' : emAnalise ? 'text-pendente' : 'text-muted',
              )}
            >
              {cumprido ? 'Pronto' : emAnalise ? 'Em análise' : 'Falta fazer'}
            </span>
          </div>

          <p className="max-w-[62ch] text-corpo text-muted">{descricao}</p>
        </div>

        {acao !== undefined ? <div className="shrink-0">{acao}</div> : null}
      </div>

      {detalhe !== undefined ? <div className="pl-12">{detalhe}</div> : null}
    </li>
  );
}
