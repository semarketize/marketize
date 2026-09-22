'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@marketize/ui';
import {
  ESTADOS,
  GERACOES,
  ROTULO_DA_GERACAO,
  ROTULO_DO_ESTADO,
  type EstadoDaGeracaoDoPlano,
  type EstadoDaTela,
} from './estado';

/**
 * As rotas onde há agente escrevendo — e que **de fato** leem `?geracao=`.
 *
 * Acrescentar uma rota aqui sem ela chamar `lerGeracao` produz o pior tipo de
 * ferramenta de revisão: quem clica não vê diferença nenhuma e conclui que o
 * estado nunca foi construído.
 */
const ROTAS_COM_GERACAO = ['/plano/estrategico', '/plano/midia'];

/**
 * Barra de desenvolvimento para trocar o estado da tela.
 *
 * Fica no topo do conteúdo, não flutuando: um controle sobreposto cobriria
 * justamente o canto onde mora a ação primária da página, que é uma das coisas
 * que se está avaliando. Ela some inteira em produção.
 *
 * A segunda fileira, "Geração", só aparece nas rotas de plano: são as únicas
 * com agente escrevendo, e portanto as únicas onde falha de streaming e agente
 * indisponível significam alguma coisa.
 */
export function AlternadorDeEstado() {
  const caminho = usePathname();
  const params = useSearchParams();
  const atual = (params.get('estado') ?? 'cheio') as EstadoDaTela;
  const geracao = (params.get('geracao') ?? 'pronto') as EstadoDaGeracaoDoPlano;

  // Oferecer "Conexão caiu" em `/anuncios` seria prometer um estado que aquela
  // página não tem como renderizar. Barra de desenvolvimento que mente custa
  // mais caro que barra nenhuma: quem revisa clica, não vê diferença, e
  // conclui que o estado não foi construído.
  const temGeracao = ROTAS_COM_GERACAO.includes(caminho);

  return (
    <div className="mb-8 flex flex-wrap items-center gap-x-2 gap-y-2 rounded-campo border border-dashed border-line-strong bg-paper px-3 py-2">
      <span className="text-micro text-muted">Estado da tela</span>

      {ESTADOS.map((estado) => (
        <Pilula
          key={estado}
          href={`${caminho}?estado=${estado}`}
          ativo={estado === atual}
          rotulo={ROTULO_DO_ESTADO[estado]}
        />
      ))}

      {temGeracao ? (
        <>
          <span className="ml-3 border-l border-line pl-3 text-micro text-muted">Geração</span>

          {GERACOES.map((valor) => (
            <Pilula
              key={valor}
              href={`${caminho}?geracao=${valor}`}
              ativo={valor === geracao}
              rotulo={ROTULO_DA_GERACAO[valor]}
            />
          ))}
        </>
      ) : null}

      <span className="ml-auto text-micro text-muted">Só em desenvolvimento</span>
    </div>
  );
}

/**
 * Link, não botão: o estado mora na URL, então navegar é a operação correta —
 * e assim cada estado tem endereço próprio para compartilhar na revisão.
 */
function Pilula({ href, ativo, rotulo }: { href: string; ativo: boolean; rotulo: string }) {
  return (
    <Link
      href={href}
      {...(ativo ? { 'aria-current': 'page' as const } : {})}
      className={cn(
        'rounded-controle px-2.5 py-1 text-micro',
        'transition-colors duration-(--movimento-rapido) ease-out',
        'foco-visivel',
        ativo ? 'bg-signal-600 font-medium text-paper' : 'text-muted hover:bg-mist',
      )}
    >
      {rotulo}
    </Link>
  );
}

/** Envelope que some em produção, para as páginas não repetirem a checagem. */
export function BarraDeDesenvolvimento() {
  if (process.env.NODE_ENV === 'production') return null;
  return <AlternadorDeEstado />;
}
