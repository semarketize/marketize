import type { ReactNode } from 'react';
import { CURSOS } from '@marketize/fixtures/cursos';
import { ProvedorDeCursos } from './ProvedorDeCursos';

/**
 * O segmento de conteúdo compartilha uma árvore de cursos.
 *
 * `CURSOS` — o catálogo **com rascunhos** — é importado aqui, num componente
 * de servidor, e desce por prop. É o app gestor: ver o que não está publicado
 * é o trabalho dele, ao contrário do app cliente, onde o mesmo import seria
 * um vazamento (ADR-0002).
 */
export default function LayoutDeCursos({ children }: { children: ReactNode }) {
  return <ProvedorDeCursos inicial={CURSOS}>{children}</ProvedorDeCursos>;
}
