import type { ReactNode } from 'react';
import { PROGRESSO_DEMO } from '@marketize/fixtures/cursos';
import { ProvedorDeProgresso } from './ProgressoDoAluno';

/**
 * O segmento inteiro de `/aprender` compartilha um progresso.
 *
 * O layout é o lugar certo porque ele **não remonta** ao navegar entre as
 * rotas filhas: marcar uma aula como concluída e voltar para o curso mostra a
 * marca, que é o comportamento que faz o medidor significar alguma coisa.
 *
 * O valor inicial vem do fixture e é passado para baixo por prop — o provedor
 * é cliente e não importa nada de `@marketize/fixtures` por conta própria.
 */
export default function LayoutDeAprender({ children }: { children: ReactNode }) {
  return <ProvedorDeProgresso inicial={PROGRESSO_DEMO}>{children}</ProvedorDeProgresso>;
}
