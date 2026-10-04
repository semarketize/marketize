'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ProgressoDoAluno } from '@marketize/core/dominio';

/**
 * O progresso do aluno, vivo entre as telas de `/aprender`.
 *
 * **Por que contexto e não servidor.** As páginas são componentes de servidor,
 * e o progresso é a única coisa aqui que muda por ação da pessoa. Renderizado
 * no servidor, marcar uma aula como concluída não atualizaria o medidor — e
 * navegar de volta para o curso devolveria o valor do fixture, apagando da
 * tela a marca que a pessoa acabou de fazer. É o pior desfecho de formulário,
 * o mesmo que `EditarTexto` já evita em Meu negócio.
 *
 * **Montado no `layout.tsx` do segmento**, não em cada página: assim ele
 * sobrevive à navegação de `/aprender` → curso → aula → curso, que é
 * exatamente o caminho onde a marca precisa persistir.
 *
 * Sem `localStorage`. Persistir progresso fabricado atravessaria a morte do
 * pacote de fixtures e traria risco de divergência entre servidor e cliente
 * na hidratação — por nada, já que o dado real vem do banco.
 */
type Contexto = {
  progresso: ProgressoDoAluno;
  concluida: (id: string) => boolean;
  alternar: (id: string) => void;
  /** Registra a aula aberta — é o ponteiro do "continue de onde parou". */
  registrarVisita: (id: string) => void;
};

const ContextoDeProgresso = createContext<Contexto | null>(null);

export function ProvedorDeProgresso({
  inicial,
  children,
}: {
  inicial: ProgressoDoAluno;
  children: ReactNode;
}) {
  const [progresso, setProgresso] = useState(inicial);

  const concluida = useCallback(
    (id: string) => progresso.aulasConcluidas.includes(id),
    [progresso.aulasConcluidas],
  );

  const alternar = useCallback((id: string) => {
    setProgresso((atual) => ({
      ...atual,
      aulasConcluidas: atual.aulasConcluidas.includes(id)
        ? atual.aulasConcluidas.filter((outra) => outra !== id)
        : [...atual.aulasConcluidas, id],
    }));
  }, []);

  const registrarVisita = useCallback((id: string) => {
    // Só escreve quando muda: sem esta guarda o efeito que chama isto na
    // montagem da aula dispararia uma renderização a cada visita, e o React
    // avisaria sobre atualização em cadeia.
    setProgresso((atual) => (atual.ultimaAula === id ? atual : { ...atual, ultimaAula: id }));
  }, []);

  const valor = useMemo<Contexto>(
    () => ({ progresso, concluida, alternar, registrarVisita }),
    [progresso, concluida, alternar, registrarVisita],
  );

  return <ContextoDeProgresso.Provider value={valor}>{children}</ContextoDeProgresso.Provider>;
}

export function useProgresso(): Contexto {
  const contexto = useContext(ContextoDeProgresso);
  if (contexto === null) {
    throw new Error('useProgresso precisa de um ProvedorDeProgresso acima na árvore.');
  }
  return contexto;
}
