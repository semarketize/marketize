import 'server-only';

import {
  PROGRESSO_DEMO,
  cursoPublicado as acharPublicado,
  cursosPublicados as publicados,
  cursosRecentes as recentes,
} from '@marketize/fixtures/cursos';
import type { Curso, ProgressoDoAluno } from '@marketize/core/dominio';

/**
 * Os cursos, e **só os publicados saem daqui**.
 *
 * O catálogo cru inclui rascunhos — texto inteiro de aula, título, descrição —
 * e o ADR-0002 diz que o bundle do cliente nunca contém dado administrativo.
 * `server-only` fecha a porta por compilação; filtrar aqui garante que nem por
 * prop um rascunho desça.
 */
export async function cursos(): Promise<Curso[]> {
  return publicados();
}

/**
 * `undefined` tanto para slug inexistente quanto para rascunho, e a tela trata
 * os dois igual: `notFound()`. Diferenciar entregaria o catálogo interno a
 * quem estivesse chutando endereços.
 */
export async function curso(slug: string): Promise<Curso | undefined> {
  return acharPublicado(slug);
}

export async function cursosRecentes(quantos = 4): Promise<Curso[]> {
  return recentes(quantos);
}

/** O que a pessoa já assistiu. */
export async function progressoDoAluno(): Promise<ProgressoDoAluno> {
  return PROGRESSO_DEMO;
}
