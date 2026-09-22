'use client';

import { Medidor } from '@marketize/ui';
import { progressoDoCurso } from '@marketize/fixtures/cursos-puros';
import type { Curso } from '@marketize/fixtures';
import { useProgresso } from './ProgressoDoAluno';

/**
 * O progresso **deste** curso, e não da trilha inteira.
 *
 * O medidor da aula somava todas as aulas de todos os módulos. O docblock
 * antigo invocava Zeigarnik — o trabalho inacabado que traz a pessoa de volta
 * — e uma barra que mistura sete cursos nunca chega a 100%, destruindo
 * exatamente o efeito que justifica a existência dela.
 */
export function MedidorDoCurso({ curso }: { curso: Curso }) {
  const { progresso } = useProgresso();
  const { concluidas, total } = progressoDoCurso(curso, progresso);

  return (
    <Medidor
      rotulo="Seu progresso"
      de={concluidas}
      ate={total}
      descricao={`${String(concluidas)} de ${String(total)} aulas`}
    />
  );
}
