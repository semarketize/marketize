import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  CabecalhoDePagina,
  Destaque,
  Icone,
  aparenciaDeBotao,
  formatarDuracao,
} from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { cursoPublicado } from '@marketize/fixtures/cursos';
import { aulasDoCurso, duracaoDoCurso } from '@marketize/fixtures/cursos-puros';
import { ListaDeAulas } from '../ListaDeAulas';
import { MedidorDoCurso } from '../MedidorDoCurso';

export async function generateMetadata({ params }: { params: Promise<{ curso: string }> }) {
  const { curso } = await params;
  const encontrado = cursoPublicado(curso);

  return {
    title: encontrado === undefined ? 'Curso · Marketize' : `${encontrado.titulo} · Marketize`,
  };
}

/**
 * A página de um curso — o sumário e o caminho de entrada.
 *
 * `cursoPublicado` devolve `undefined` tanto para slug inexistente quanto para
 * rascunho, e os dois caem no mesmo `notFound()`. Diferenciar — "existe, mas
 * não está no ar" — entregaria o catálogo interno a quem estivesse chutando
 * endereços.
 */
export default async function PaginaDoCurso({ params }: { params: Promise<{ curso: string }> }) {
  const { curso: slug } = await params;
  const curso = cursoPublicado(slug);

  if (curso === undefined) notFound();

  const aulas = aulasDoCurso(curso);
  const primeira = aulas[0];

  return (
    <div className="flex flex-col gap-10">
      <Link
        href="/aprender"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Todos os cursos
      </Link>

      {/* O `<h1>` da página fica no cabeçalho, não no herói: `Destaque`
          renderiza `<h2>`, e dois títulos de primeiro nível na mesma tela
          quebram a hierarquia que o leitor de tela usa para navegar. */}
      <CabecalhoDePagina
        titulo={curso.titulo}
        descricao={`${String(aulas.length)} aulas · ${formatarDuracao(duracaoDoCurso(curso))}`}
      />

      <Destaque
        titulo={curso.titulo}
        descricao={curso.descricao}
        imagem={curso.banner}
        alt={`Capa do curso ${curso.titulo}`}
        acao={
          primeira === undefined ? undefined : (
            <Link
              href={`/aprender/${curso.slug}/${primeira.aula.slug}`}
              className={aparenciaDeBotao({ variante: 'primaria', tamanho: 'lg' })}
            >
              Começar pela primeira aula
            </Link>
          )
        }
        apoio={<MedidorDoCurso curso={curso} />}
      />

      <ListaDeAulas curso={curso} />
    </div>
  );
}
