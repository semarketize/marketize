'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Aula, Curso, Modulo } from '@marketize/core/dominio';

/** As chaves que o tipo declarou como opcionais. */
type ChavesOpcionais<T> = {
  [K in keyof T]-?: Record<string, never> extends Pick<T, K> ? K : never;
}[keyof T];

/**
 * Uma alteração parcial que **pode apagar** um campo opcional — e só ele.
 *
 * `Partial<Aula>` não serve com `exactOptionalPropertyTypes`: ali `video?:
 * string` significa "a chave pode faltar", não "pode valer `undefined`", e
 * então não existe jeito de dizer "esta aula deixou de ter vídeo". Como
 * limpar o vídeo é um estado de verdade — a lista do curso mostra o selo "Sem
 * vídeo" —, o tipo precisa admitir o `undefined` explícito.
 *
 * Mas só nos opcionais. A primeira tentativa afrouxou tudo, e aí passava a
 * compilar `atualizarCurso(id, { titulo: undefined })`, que produziria um
 * curso sem título — o tipo pararia de proteger justamente o que ele existe
 * para proteger.
 *
 * `Omit` antes da interseção, e não `Partial<T> & {...}`: interseção exige que
 * os **dois** lados valham, e o `Partial` estrito continuaria recusando o
 * `undefined` que o outro lado acabou de permitir.
 */
type Mudanca<T> = Omit<Partial<T>, ChavesOpcionais<T>> & {
  [K in ChavesOpcionais<T>]?: T[K] | undefined;
};

/**
 * A árvore de cursos, viva entre as telas do gestor.
 *
 * **Por que existe.** As páginas são componentes de servidor e leem o fixture,
 * que é imutável. Sem um estado compartilhado, editar uma aula e voltar para o
 * curso mostraria o texto antigo — o pior desfecho de formulário, e o mesmo
 * que `EditarTexto` já evita no app cliente: a pessoa salva, vê o valor
 * anterior de volta, e conclui que não funcionou.
 *
 * **Montado no `layout.tsx` do segmento**, então sobrevive à navegação
 * `/cursos` → curso → aula → curso, que é o caminho onde a edição precisa
 * persistir.
 *
 * **É aqui que a árvore embutida cobra o preço dela**, e cobra uma vez só:
 * alterar uma aula significa descer curso → módulo → aula e reconstruir os
 * três níveis. Em troca, a ordem é o índice do array — não existe campo
 * `posicao` para sair de sincronia, e mover é um `splice`.
 *
 * Sem persistência. Quando o backend chegar, cada função destas vira uma
 * chamada e o estado passa a ser cache do servidor.
 */
type Acoes = {
  cursos: Curso[];
  acharCurso: (slug: string) => Curso | undefined;

  criarCurso: (dados: { titulo: string; slug: string; descricao: string }) => void;
  atualizarCurso: (id: string, mudanca: Mudanca<Curso>) => void;
  publicar: (id: string) => void;
  despublicar: (id: string) => void;

  criarModulo: (cursoId: string, titulo: string) => void;
  atualizarModulo: (cursoId: string, moduloId: string, mudanca: Mudanca<Modulo>) => void;
  removerModulo: (cursoId: string, moduloId: string) => void;
  moverModulo: (cursoId: string, moduloId: string, direcao: -1 | 1) => void;

  criarAula: (cursoId: string, moduloId: string, titulo: string) => void;
  atualizarAula: (cursoId: string, aulaId: string, mudanca: Mudanca<Aula>) => void;
  removerAula: (cursoId: string, aulaId: string) => void;
  moverAula: (cursoId: string, moduloId: string, aulaId: string, direcao: -1 | 1) => void;
  /** Mover entre módulos é um campo de formulário, não um gesto de arrastar. */
  moverAulaParaModulo: (cursoId: string, aulaId: string, destinoId: string) => void;
};

const Contexto = createContext<Acoes | null>(null);

/**
 * Aplica a mudança, **apagando** as chaves cujo valor é `undefined`.
 *
 * É a diferença que `exactOptionalPropertyTypes` existe para marcar: um objeto
 * com `video: undefined` não é o mesmo que um objeto sem `video`. O primeiro
 * tem a chave e ela vale nada; o segundo não tem a chave. Um `{...alvo,
 * ...mudanca}` produziria o primeiro, e o tipo `Aula` — que diz `video?:
 * string` — recusa isso, com razão: no banco a diferença é entre uma coluna
 * nula e uma coluna que não foi tocada.
 */
function aplicar<T extends object>(alvo: T, mudanca: Record<string, unknown>): T {
  const resultado = { ...alvo } as Record<string, unknown>;

  for (const [chave, valor] of Object.entries(mudanca)) {
    if (valor === undefined) delete resultado[chave];
    else resultado[chave] = valor;
  }

  return resultado as T;
}

/** Hoje, em ISO. É o que `atualizadoEm` guarda. */
function hoje(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Troca dois vizinhos de lugar. Devolve o array original se não há vizinho. */
function trocar<T>(lista: T[], indice: number, direcao: -1 | 1): T[] {
  const destino = indice + direcao;
  if (indice < 0 || destino < 0 || destino >= lista.length) return lista;

  const copia = [...lista];
  const atual = copia[indice];
  const outro = copia[destino];
  if (atual === undefined || outro === undefined) return lista;

  copia[indice] = outro;
  copia[destino] = atual;
  return copia;
}

export function ProvedorDeCursos({ inicial, children }: { inicial: Curso[]; children: ReactNode }) {
  const [cursos, setCursos] = useState(inicial);

  /** Reescreve um curso pelo id, marcando a data de atualização. */
  const mexerNoCurso = useCallback((id: string, transformar: (curso: Curso) => Curso) => {
    setCursos((atual) =>
      atual.map((curso) =>
        curso.id === id ? { ...transformar(curso), atualizadoEm: hoje() } : curso,
      ),
    );
  }, []);

  const valor = useMemo<Acoes>(() => {
    const mexerNoModulo = (
      cursoId: string,
      moduloId: string,
      transformar: (modulo: Modulo) => Modulo,
    ) =>
      mexerNoCurso(cursoId, (curso) => ({
        ...curso,
        modulos: curso.modulos.map((m) => (m.id === moduloId ? transformar(m) : m)),
      }));

    /** O módulo que contém uma aula — a busca que a árvore embutida exige. */
    const moduloDaAula = (curso: Curso, aulaId: string) =>
      curso.modulos.find((m) => m.aulas.some((a) => a.id === aulaId));

    return {
      cursos,
      acharCurso: (slug) => cursos.find((c) => c.slug === slug),

      criarCurso: ({ titulo, slug, descricao }) => {
        const id = `c-${slug}-${String(Date.now())}`;
        setCursos((atual) => [
          {
            id,
            slug,
            titulo,
            descricao,
            capa: '',
            banner: '',
            // Nasce rascunho, sempre. Um curso criado já publicado apareceria
            // para os clientes sem banner, sem aula e sem ninguém ter
            // decidido que ele estava pronto.
            estado: 'rascunho',
            atualizadoEm: hoje(),
            modulos: [],
          },
          ...atual,
        ]);
      },

      atualizarCurso: (id, mudanca) => mexerNoCurso(id, (curso) => aplicar(curso, mudanca)),

      publicar: (id) =>
        mexerNoCurso(id, (curso) => ({
          ...curso,
          estado: 'publicado',
          // A data só nasce na primeira publicação: republicar depois de uma
          // correção não pode empurrar o curso de volta para o topo de
          // "adicionados recentemente".
          publicadoEm: curso.publicadoEm ?? hoje(),
        })),

      despublicar: (id) => mexerNoCurso(id, (curso) => ({ ...curso, estado: 'rascunho' })),

      criarModulo: (cursoId, titulo) =>
        mexerNoCurso(cursoId, (curso) => ({
          ...curso,
          modulos: [...curso.modulos, { id: `m-${String(Date.now())}`, titulo, aulas: [] }],
        })),

      atualizarModulo: (cursoId, moduloId, mudanca) =>
        mexerNoModulo(cursoId, moduloId, (modulo) => aplicar(modulo, mudanca)),

      removerModulo: (cursoId, moduloId) =>
        mexerNoCurso(cursoId, (curso) => ({
          ...curso,
          modulos: curso.modulos.filter((m) => m.id !== moduloId),
        })),

      moverModulo: (cursoId, moduloId, direcao) =>
        mexerNoCurso(cursoId, (curso) => ({
          ...curso,
          modulos: trocar(
            curso.modulos,
            curso.modulos.findIndex((m) => m.id === moduloId),
            direcao,
          ),
        })),

      criarAula: (cursoId, moduloId, titulo) =>
        mexerNoModulo(cursoId, moduloId, (modulo) => ({
          ...modulo,
          aulas: [
            ...modulo.aulas,
            {
              id: `a-${String(Date.now())}`,
              slug: `aula-${String(modulo.aulas.length + 1)}`,
              titulo,
              duracaoEmMinutos: 5,
              capa: '',
              resumo: '',
              pontos: [],
            },
          ],
        })),

      atualizarAula: (cursoId, aulaId, mudanca) =>
        mexerNoCurso(cursoId, (curso) => ({
          ...curso,
          modulos: curso.modulos.map((m) => ({
            ...m,
            aulas: m.aulas.map((a) => (a.id === aulaId ? aplicar(a, mudanca) : a)),
          })),
        })),

      removerAula: (cursoId, aulaId) =>
        mexerNoCurso(cursoId, (curso) => ({
          ...curso,
          modulos: curso.modulos.map((m) => ({
            ...m,
            aulas: m.aulas.filter((a) => a.id !== aulaId),
          })),
        })),

      moverAula: (cursoId, moduloId, aulaId, direcao) =>
        mexerNoModulo(cursoId, moduloId, (modulo) => ({
          ...modulo,
          aulas: trocar(
            modulo.aulas,
            modulo.aulas.findIndex((a) => a.id === aulaId),
            direcao,
          ),
        })),

      moverAulaParaModulo: (cursoId, aulaId, destinoId) =>
        mexerNoCurso(cursoId, (curso) => {
          const origem = moduloDaAula(curso, aulaId);
          const aula = origem?.aulas.find((a) => a.id === aulaId);
          if (origem === undefined || aula === undefined || origem.id === destinoId) return curso;

          return {
            ...curso,
            modulos: curso.modulos.map((m) => {
              if (m.id === origem.id)
                return { ...m, aulas: m.aulas.filter((a) => a.id !== aulaId) };
              if (m.id === destinoId) return { ...m, aulas: [...m.aulas, aula] };
              return m;
            }),
          };
        }),
    };
  }, [cursos, mexerNoCurso]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useCursos(): Acoes {
  const contexto = useContext(Contexto);
  if (contexto === null) {
    throw new Error('useCursos precisa de um ProvedorDeCursos acima na árvore.');
  }
  return contexto;
}
