import type { ReactNode } from 'react';
import { cursos } from '../../_dados/cursos';
import { ProvedorDeCursos } from './ProvedorDeCursos';

/**
 * O segmento de conteúdo compartilha uma árvore de cursos.
 *
 * O catálogo **com rascunhos** vem de `_dados/`, num componente de servidor, e
 * desce por prop. É o app gestor: ver o que não está publicado é o trabalho
 * dele, ao contrário do app cliente, onde o mesmo dado seria um vazamento
 * (ADR-0002) — e é por isso que os dois apps têm `_dados/cursos.ts` com
 * comportamentos opostos em vez de um módulo compartilhado.
 */
export default async function LayoutDeCursos({ children }: { children: ReactNode }) {
  const inicial = await cursos();

  return <ProvedorDeCursos inicial={inicial}>{children}</ProvedorDeCursos>;
}
