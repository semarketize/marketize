import type { Aula, Curso, Modulo, ProgressoDoAluno } from './tipos';

/**
 * Os seletores **puros** de curso — e o motivo de morarem num arquivo próprio
 * é mais importante que o que eles fazem.
 *
 * `cursos.ts` importa `CURSOS`, o catálogo cru **com rascunhos**. Em ESM, um
 * import é do módulo inteiro: se estas funções morassem lá, qualquer
 * componente `'use client'` que importasse `progressoDoCurso` arrastaria o
 * catálogo junto para o bundle do navegador — inclusive o texto de um curso
 * que ainda não foi ao ar. O ADR-0002 proíbe exatamente isso, e o defeito seria
 * invisível na tela.
 *
 * Aqui não há um único import de dado. Só tipos, que somem na compilação.
 * Componentes de cliente importam **daqui**; componentes de servidor importam
 * as portas de entrada de `cursos.ts`.
 */

/** Uma aula com o contexto que a tela precisa e que ela sozinha não carrega. */
export type AulaNoCurso = {
  aula: Aula;
  modulo: Modulo;
  /** 1-based, derivada do índice. Não existe campo `posicao` em lugar nenhum. */
  posicaoNoModulo: number;
  posicaoNoCurso: number;
};

/** Todas as aulas do curso, achatadas na ordem de leitura. */
export function aulasDoCurso(curso: Curso): AulaNoCurso[] {
  const lista: AulaNoCurso[] = [];

  for (const modulo of curso.modulos) {
    modulo.aulas.forEach((aula, indice) => {
      lista.push({
        aula,
        modulo,
        posicaoNoModulo: indice + 1,
        posicaoNoCurso: lista.length + 1,
      });
    });
  }

  return lista;
}

export function acharAula(curso: Curso, slug: string): AulaNoCurso | undefined {
  return aulasDoCurso(curso).find((item) => item.aula.slug === slug);
}

/** A anterior e a próxima, para o rodapé da aula não prometer link morto. */
export function vizinhas(
  curso: Curso,
  slug: string,
): { anterior?: AulaNoCurso; proxima?: AulaNoCurso } {
  const lista = aulasDoCurso(curso);
  const indice = lista.findIndex((item) => item.aula.slug === slug);
  if (indice === -1) return {};

  const anterior = lista[indice - 1];
  const proxima = lista[indice + 1];

  return {
    ...(anterior !== undefined ? { anterior } : {}),
    ...(proxima !== undefined ? { proxima } : {}),
  };
}

export function duracaoDoCurso(curso: Curso): number {
  return aulasDoCurso(curso).reduce((soma, item) => soma + item.aula.duracaoEmMinutos, 0);
}

export function progressoDoCurso(
  curso: Curso,
  progresso: ProgressoDoAluno,
): { concluidas: number; total: number } {
  const lista = aulasDoCurso(curso);
  const concluidas = lista.filter((item) =>
    progresso.aulasConcluidas.includes(item.aula.id),
  ).length;

  return { concluidas, total: lista.length };
}

export function aulaConcluida(progresso: ProgressoDoAluno, id: string): boolean {
  return progresso.aulasConcluidas.includes(id);
}

/**
 * Onde o herói de `/aprender` aponta — e ele nunca fica vazio.
 *
 * Quatro degraus, e o quarto é o que garante isso. Um herói que some quando
 * não há progresso deixaria a tela abrindo com uma prateleira, e quem chega
 * pela primeira vez veria justamente a versão mais fraca dela.
 *
 * `novo` diz a quem chama se o rótulo é "Continue de onde parou" ou "Comece
 * por aqui" — a mesma peça, duas promessas diferentes.
 */
export function retomarEm(
  publicados: Curso[],
  progresso: ProgressoDoAluno,
): (AulaNoCurso & { curso: Curso; novo: boolean }) | undefined {
  // 1 e 2 — o ponteiro da última aula aberta.
  if (progresso.ultimaAula !== undefined) {
    for (const curso of publicados) {
      const lista = aulasDoCurso(curso);
      const indice = lista.findIndex((item) => item.aula.id === progresso.ultimaAula);
      if (indice === -1) continue;

      const atual = lista[indice];
      if (atual !== undefined && !aulaConcluida(progresso, atual.aula.id)) {
        return { ...atual, curso, novo: false };
      }

      // Já concluída: a próxima do mesmo curso, se houver.
      const seguinte = lista
        .slice(indice + 1)
        .find((item) => !aulaConcluida(progresso, item.aula.id));
      if (seguinte !== undefined) return { ...seguinte, curso, novo: false };
    }
  }

  // 3 — sem ponteiro, mas há progresso em algum curso.
  for (const curso of publicados) {
    const lista = aulasDoCurso(curso);
    const tocado = lista.some((item) => aulaConcluida(progresso, item.aula.id));
    if (!tocado) continue;

    const pendente = lista.find((item) => !aulaConcluida(progresso, item.aula.id));
    if (pendente !== undefined) return { ...pendente, curso, novo: false };
  }

  // 4 — nada começado: a primeira aula do primeiro curso.
  for (const curso of publicados) {
    const primeira = aulasDoCurso(curso)[0];
    if (primeira !== undefined) return { ...primeira, curso, novo: true };
  }

  return undefined;
}

/** Cursos começados e não terminados — a prateleira "Continuar". */
export function cursosEmAndamentoEm(publicados: Curso[], progresso: ProgressoDoAluno): Curso[] {
  return publicados.filter((curso) => {
    const { concluidas, total } = progressoDoCurso(curso, progresso);
    return concluidas > 0 && concluidas < total;
  });
}

/** Os mais recentes primeiro. Rascunho não entra — não tem `publicadoEm`. */
export function cursosRecentesEm(publicados: Curso[], quantos = 4): Curso[] {
  return [...publicados]
    .sort((a, b) => (b.publicadoEm ?? '').localeCompare(a.publicadoEm ?? ''))
    .slice(0, quantos);
}
