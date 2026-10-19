import { CabecalhoDePagina } from '@marketize/ui';
import { ListaDeCursos, NovoCurso } from './ListaDeCursos';

export const metadata = { title: 'Cursos · Gestor' };

/**
 * O catálogo de conteúdo — onde os cursos que o cliente vê em `/aprender` são
 * criados e publicados.
 *
 * A lista e o botão de criar são clientes porque leem e escrevem na árvore do
 * `ProvedorDeCursos`. A página continua servidor e só resolve o estado da
 * tela.
 */
export default async function Cursos() {
  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Cursos"
        descricao="O que aparece em Aprender, no painel do cliente. Rascunho não é visível para ninguém de fora."
        acao={<NovoCurso />}
      />

      <ListaDeCursos />
    </div>
  );
}
