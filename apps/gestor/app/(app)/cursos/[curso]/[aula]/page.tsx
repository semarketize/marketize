import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDePagina, Icone } from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { curso as acharCurso } from '../../../../_dados/cursos';
import { acharAula } from '@marketize/core/dominio';
import { EditorDaAula } from './EditorDaAula';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ curso: string; aula: string }>;
}) {
  const { curso, aula } = await params;
  const encontrado = await acharCurso(curso);
  const item = encontrado === undefined ? undefined : acharAula(encontrado, aula);

  return { title: item === undefined ? 'Aula · Gestor' : `${item.aula.titulo} · Gestor` };
}

export default async function PaginaDaAula({
  params,
}: {
  params: Promise<{ curso: string; aula: string }>;
}) {
  const { curso: slugDoCurso, aula: slugDaAula } = await params;

  const curso = await acharCurso(slugDoCurso);
  if (curso === undefined) notFound();

  const item = acharAula(curso, slugDaAula);
  if (item === undefined) notFound();

  return (
    <div className="flex flex-col gap-10">
      <Link
        href={`/cursos/${curso.slug}`}
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        {curso.titulo}
      </Link>

      <CabecalhoDePagina titulo={item.aula.titulo} descricao={`Módulo: ${item.modulo.titulo}`} />

      <EditorDaAula cursoSlug={slugDoCurso} aulaSlug={slugDaAula} />
    </div>
  );
}
