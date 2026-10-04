import { CURSOS } from './catalogo';
import { cursosEmAndamentoEm, cursosRecentesEm, retomarEm } from '@marketize/core/dominio';
import type { Curso, ProgressoDoAluno } from '@marketize/core/dominio';

/**
 * As portas de entrada do catálogo — o que vira query no dia do banco.
 *
 * Este módulo importa `CURSOS`, que **inclui rascunhos**. Por isso ele é
 * território de componente de servidor: nenhum arquivo `'use client'` do app
 * cliente deve importar daqui. Os seletores que uma tela de cliente precisa
 * usar estão em `cursos-puros.ts`, que não toca em dado nenhum.
 */

export function cursosPublicados(): Curso[] {
  return CURSOS.filter((curso) => curso.estado === 'publicado');
}

/**
 * Devolve `undefined` tanto para slug inexistente quanto para rascunho, e os
 * dois casos são tratados igual pela tela: `notFound()`.
 *
 * Diferenciar — "existe, mas está em rascunho" — entregaria o catálogo interno
 * a quem estivesse chutando endereços.
 */
export function cursoPublicado(slug: string): Curso | undefined {
  return cursosPublicados().find((curso) => curso.slug === slug);
}

/* ───────── Atalhos que fecham sobre o catálogo, para o servidor ────────── */

export function retomar(progresso: ProgressoDoAluno) {
  return retomarEm(cursosPublicados(), progresso);
}

export function cursosEmAndamento(progresso: ProgressoDoAluno): Curso[] {
  return cursosEmAndamentoEm(cursosPublicados(), progresso);
}

export function cursosRecentes(quantos = 4): Curso[] {
  return cursosRecentesEm(cursosPublicados(), quantos);
}

/** Reexportados daqui para haver um caminho só até o catálogo. */
export { CURSOS, PROGRESSO_DEMO } from './catalogo';
