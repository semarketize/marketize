'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '../cn';
import { Icone } from './Icone';
import { Aprovado, Atencao, Fechar, Informacao } from '../icones';

/**
 * Toast — docs/design-system.md §1.7, §4 e §7.
 *
 * O §4 exige **continuidade de verbo**: "Aprovar" vira "Aprovando" e termina
 * em "Aprovado". A última parte não tem onde acontecer sem isto — o botão
 * volta ao normal e a pessoa fica sem saber se a ação valeu. É a peça que
 * fechava o ciclo de toda ação de efeito local do produto, e ela faltava.
 *
 * `--shadow-toast` existia no CSS com zero consumidores desde o primeiro dia:
 * prova de que o componente nunca foi feito.
 *
 * **Por que não é modal nem popover.** Toast informa um desfecho que já
 * aconteceu; não pede decisão e não pode roubar o foco. Quem acabou de clicar
 * em "Aprovar" está olhando o resultado na tela, e mover o foco para um aviso
 * tiraria a pessoa de onde ela está. Daí `role="status"` e `aria-live`, que
 * anunciam sem interromper.
 *
 * **Desfazer muda isso, mas só um pouco.** Um toast com ação continua sem
 * roubar foco — mas ele precisa durar mais, porque a pessoa tem de ler,
 * decidir e alcançar o botão. Por isso `duracao` cresce sozinha quando há
 * ação, e a contagem pausa no hover e no foco: um toast que some enquanto a
 * pessoa move o mouse até ele é uma promessa quebrada.
 */
/**
 * **Aviso, e não "Notificação".** O nome é decisão, não estilo: `Notificacao`
 * já existe no domínio como a mensagem persistente que o sino do rodapé
 * guarda — mandada pela equipe ou pelo agente, lida quando a pessoa quiser.
 * Isto aqui é o oposto: some sozinho e ninguém guarda, porque some depois de
 * já ter cumprido o papel. Dois nomes iguais colidiriam no import de qualquer
 * tela que precise das duas e — pior — fariam alguém procurar um histórico de
 * toasts que não existe.
 */
export type TomDoAviso = 'sucesso' | 'atencao' | 'informacao';

export type Aviso = {
  id: string;
  tom: TomDoAviso;
  /** A frase do desfecho. "Campanha pausada", não "Sucesso!". */
  mensagem: string;
  /** Um detalhe curto, quando a frase sozinha deixa pergunta no ar. */
  detalhe?: string;
  /** Desfazer, ver, abrir. Fecha o toast ao ser acionada. */
  acao?: { rotulo: string; aoAcionar: () => void };
  duracao?: number;
};

type Avisar = (aviso: Omit<Aviso, 'id'>) => void;

const ContextoDeAvisos = createContext<Avisar | null>(null);

/** Tempo de leitura confortável para uma frase curta. */
const DURACAO_PADRAO = 4000;
/** Com ação, a pessoa precisa ler, decidir e alcançar o botão. */
const DURACAO_COM_ACAO = 8000;

export function ProvedorDeAvisos({ children }: { children: ReactNode }) {
  const [fila, setFila] = useState<Aviso[]>([]);
  const proximo = useRef(0);

  const avisar = useCallback<Avisar>((nova) => {
    proximo.current += 1;
    const id = `aviso-${String(proximo.current)}`;

    setFila((atual) => {
      // Teto de três. Acima disso a pilha vira parede: o §3 limita o que se
      // lê de relance, e um toast que empurra outro para fora da tela antes
      // de ser lido não informou nada. O mais antigo sai primeiro.
      const proximaFila = [...atual, { ...nova, id }];
      return proximaFila.slice(-3);
    });
  }, []);

  const dispensar = useCallback((id: string) => {
    setFila((atual) => atual.filter((n) => n.id !== id));
  }, []);

  return (
    <ContextoDeAvisos.Provider value={avisar}>
      {children}

      {/*
        `role="region"` com nome: sem ele, quem navega por regiões não tem
        como voltar a um toast que acabou de ser anunciado e ainda está na
        tela. `aria-live` fica em cada toast, não aqui, para que a região
        exista antes do primeiro aviso — região criada junto com o conteúdo
        às vezes não é anunciada.
      */}
      <div
        role="region"
        aria-label="Avisos"
        className={cn(
          'pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2',
          'px-4 pb-4 amplo:items-end amplo:px-8 amplo:pb-8',
          // O botão de ajuda mora no canto inferior direito: sem esta folga
          // em telas largas, o toast pousaria em cima dele.
          'amplo:pr-28',
        )}
      >
        {fila.map((aviso) => (
          <CaixaDeAviso key={aviso.id} aviso={aviso} aoDispensar={dispensar} />
        ))}
      </div>
    </ContextoDeAvisos.Provider>
  );
}

/**
 * Como qualquer tela dispara um aviso.
 *
 * Lança quando não há provedor, em vez de devolver uma função vazia: um toast
 * que silenciosamente não aparece é um desfecho que a pessoa nunca recebe, e
 * o defeito só apareceria em revisão manual. Falhar no desenvolvimento é mais
 * barato.
 */
export function useAvisos(): Avisar {
  const avisar = useContext(ContextoDeAvisos);
  if (avisar === null) {
    throw new Error('useAvisos precisa de um ProvedorDeAvisos acima na árvore.');
  }
  return avisar;
}

const TOM: Record<TomDoAviso, { icone: typeof Aprovado; cor: string }> = {
  sucesso: { icone: Aprovado, cor: 'text-aprovado' },
  atencao: { icone: Atencao, cor: 'text-pendente' },
  informacao: { icone: Informacao, cor: 'text-signal-600' },
};

function CaixaDeAviso({
  aviso,
  aoDispensar,
}: {
  aviso: Aviso;
  aoDispensar: (id: string) => void;
}) {
  const [pausado, setPausado] = useState(false);
  const { icone, cor } = TOM[aviso.tom];

  const duracao = aviso.duracao ?? (aviso.acao !== undefined ? DURACAO_COM_ACAO : DURACAO_PADRAO);

  useEffect(() => {
    if (pausado) return;

    const id = window.setTimeout(() => aoDispensar(aviso.id), duracao);
    return () => window.clearTimeout(id);
    // `pausado` reinicia a contagem ao sair do hover, e isso é deliberado:
    // quem passou o mouse estava lendo, e devolver o tempo inteiro é mais
    // gentil que devolver os 300ms que sobravam.
  }, [pausado, duracao, aviso.id, aoDispensar]);

  return (
    <div
      // `status` e não `alert`: desfecho de ação não interrompe a leitura em
      // curso. `alert` é para o que exige atenção imediata, e nada que passa
      // por aqui exige.
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className={cn(
        // `pointer-events-auto` porque o contêiner os desliga: ele cobre a
        // largura da tela e bloquearia cliques no conteúdo por baixo.
        'pointer-events-auto flex w-full max-w-[26rem] items-start gap-3',
        'rounded-container border border-line bg-paper p-4 shadow-toast',
        'entrada-de-toast motion-reduce:animate-none',
      )}
    >
      {/* Ícone acompanha; quem carrega o significado é a frase (§1.9 e §2). */}
      <Icone de={icone} tamanho="acao" className={cn('mt-0.5 shrink-0', cor)} />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-apoio font-medium text-ink">{aviso.mensagem}</p>

        {aviso.detalhe !== undefined ? (
          <p className="text-apoio text-muted">{aviso.detalhe}</p>
        ) : null}

        {aviso.acao !== undefined ? (
          <button
            type="button"
            onClick={() => {
              aviso.acao?.aoAcionar();
              aoDispensar(aviso.id);
            }}
            className={cn(
              'mt-1 self-start rounded-campo text-apoio font-medium text-signal-600',
              'underline underline-offset-2 hover:text-signal-800 foco-visivel',
            )}
          >
            {aviso.acao.rotulo}
          </button>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => aoDispensar(aviso.id)}
        className={cn(
          'alvo-de-toque -m-1 grid size-7 shrink-0 place-items-center rounded-controle text-muted',
          'transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist hover:text-ink',
          'foco-visivel',
        )}
      >
        {/* Botão só-ícone leva rótulo, e o rótulo nomeia o que fecha (§1.9). */}
        <Icone de={Fechar} tamanho="acao" rotulo={`Dispensar: ${aviso.mensagem}`} />
      </button>
    </div>
  );
}
