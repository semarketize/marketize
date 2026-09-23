import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabecalhoDePagina, Icone } from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { CURSOS } from '@marketize/fixtures/cursos';
import { acharAula } from '@marketize/fixtures/cursos-puros';
import { EditorDaAula } from './EditorDaAula';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ curso: string; aula: string }>;
}) {
  const { curso, aula } = await params;
  const encontrado = CURSOS.find((c) => c.slug === curso);
  const item = encontrado === undefined ? undefined : acharAula(encontrado, aula);

  return { title: item === undefined ? 'Aula · Gestor' : `${item.aula.titulo} · Gestor` };
}

export default async function PaginaDaAula({
  params,
}: {
  params: Promise<{ curso: string; aula: string }>;
}) {
  const { curso: slugDoCurso, aula: slugDaAula } = await params;

  const curso = CURSOS.find((c) => c.slug === slugDoCurso);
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
