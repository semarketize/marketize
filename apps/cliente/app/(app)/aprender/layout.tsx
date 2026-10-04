import type { ReactNode } from 'react';
import { progressoDoAluno } from '../../_dados/cursos';
import { ProvedorDeProgresso } from './ProgressoDoAluno';

/**
 * O segmento inteiro de `/aprender` compartilha um progresso.
 *
 * O layout é o lugar certo porque ele **não remonta** ao navegar entre as
 * rotas filhas: marcar uma aula como concluída e voltar para o curso mostra a
 * marca, que é o comportamento que faz o medidor significar alguma coisa.
 *
 * O valor inicial vem de `_dados/` e é passado para baixo por prop — o provedor
 * é cliente e não alcança a fonte por conta própria. Quando o progresso vier do
 * banco, é só esta linha que muda.
 */
export default async function LayoutDeAprender({ children }: { children: ReactNode }) {
  const inicial = await progressoDoAluno();

  return <ProvedorDeProgresso inicial={inicial}>{children}</ProvedorDeProgresso>;
}
