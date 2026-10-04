import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDePagina, Icone, Selo } from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { curso as acharCurso } from '../../../_dados/cursos';
import { EditorDoCurso } from './EditorDoCurso';

export async function generateMetadata({ params }: { params: Promise<{ curso: string }> }) {
  const { curso } = await params;
  const encontrado = await acharCurso(curso);

  return { title: encontrado === undefined ? 'Curso · Gestor' : `${encontrado.titulo} · Gestor` };
}

/**
 * O editor de um curso.
 *
 * **O `curso()` daqui acha rascunho**, ao contrário do homônimo no app
 * cliente. Ver e editar rascunho é o trabalho desta tela; é justamente o
 * estado em que um curso passa mais tempo.
 *
 * O `notFound` cobre só o primeiro carregamento: daqui em diante quem manda é
 * a árvore do provedor, que pode ter cursos criados nesta sessão e ainda
 * ausentes da fonte.
 */
export default async function PaginaDoCurso({ params }: { params: Promise<{ curso: string }> }) {
  const { curso: slug } = await params;
  const curso = await acharCurso(slug);

  if (curso === undefined) notFound();

  return (
    <div className="flex flex-col gap-10">
      <Link
        href="/cursos"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Todos os cursos
      </Link>

      <CabecalhoDePagina
        titulo={curso.titulo}
        descricao={`/aprender/${curso.slug}`}
        acao={
          curso.estado === 'publicado' ? (
            <Selo tom="aprovado">Publicado</Selo>
          ) : (
            <Selo tom="pendente">Rascunho</Selo>
          )
        }
      />

      <EditorDoCurso slug={slug} />
    </div>
  );
}
