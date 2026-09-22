import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  CabecalhoDePagina,
  Card,
  Icone,
  Miniatura,
  SecaoDePagina,
  elo,
  formatarDuracao,
} from '@marketize/ui';
import { Confirmar, Retomar, Voltar } from '@marketize/ui/icones';
import { cursoPublicado } from '@marketize/fixtures/cursos';
import { acharAula, vizinhas } from '@marketize/fixtures/cursos-puros';
import { ListaDeAulas } from '../../ListaDeAulas';
import { MedidorDoCurso } from '../../MedidorDoCurso';
import { RodapeDaAula } from './RodapeDaAula';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ curso: string; aula: string }>;
}) {
  const { curso, aula } = await params;
  const encontrado = cursoPublicado(curso);
  const item = encontrado === undefined ? undefined : acharAula(encontrado, aula);

  return { title: item === undefined ? 'Aula · Marketize' : `${item.aula.titulo} · Marketize` };
}

/**
 * Uma aula — fluxo-e-navegacao.md §3, Fase 10.
 *
 * O vídeo abre a tela porque é o conteúdo; o resumo escrito vem logo abaixo
 * porque metade deste público assiste sem som, no balcão, entre um cliente e
 * outro. Escolher um dos dois seria escolher metade das pessoas.
 *
 * **Uma coluna, sem trilho lateral de aulas estilo Hotmart** — e a conta é o
 * que decide. O único breakpoint do sistema é `amplo: 860px` (ADR-0008 proíbe
 * o segundo). No ponto exato em que a segunda coluna poderia ligar, sobram
 * `860 − 248 (sidebar) − 64 (respiro) = 548px`; com um trilho de 300px o vídeo
 * ficaria com 248px. A lista do módulo atual vai **abaixo** do conteúdo, que é
 * onde ela cabe sem inventar breakpoint.
 */
export default async function Aula({
  params,
}: {
  params: Promise<{ curso: string; aula: string }>;
}) {
  const { curso: slugDoCurso, aula: slugDaAula } = await params;

  const curso = cursoPublicado(slugDoCurso);
  if (curso === undefined) notFound();

  const item = acharAula(curso, slugDaAula);
  if (item === undefined) notFound();

  const { anterior, proxima } = vizinhas(curso, slugDaAula);

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <Link
        href={`/aprender/${curso.slug}`}
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        {curso.titulo}
      </Link>

      <CabecalhoDePagina
        titulo={item.aula.titulo}
        descricao={`${item.modulo.titulo} · aula ${String(item.posicaoNoModulo)} · ${formatarDuracao(item.aula.duracaoEmMinutos)}`}
      />

      {/*
        O lugar do vídeo. `Miniatura` com proporção de paisagem reserva o
        espaço exato que o player vai ocupar, então a página não salta quando
        ele carregar (§4) — e enquanto a Fase 10 não chega, a caixa mostra o
        que vai ser em vez de um retângulo mudo.
      */}
      <div className="relative">
        <Miniatura
          src={item.aula.capa}
          alt={`Capa da aula ${item.aula.titulo}`}
          proporcao="paisagem"
        />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="grid size-16 place-items-center rounded-controle bg-paper/90 shadow-dropdown">
            <Icone de={Retomar} tamanho="destaque" className="text-signal-600" />
          </span>
        </div>
      </div>

      <div className="max-w-(--medida-largura-de-cartao)">
        <MedidorDoCurso curso={curso} />
      </div>

      <SecaoDePagina
        titulo="O essencial desta aula"
        descricao="Se você não puder assistir agora, isto já resolve."
      >
        <Card className="flex flex-col gap-5">
          <p className="max-w-[62ch] text-corpo text-ink">{item.aula.resumo}</p>

          <ul className="flex flex-col gap-3">
            {item.aula.pontos.map((ponto) => (
              <li key={ponto} className="flex items-start gap-3">
                <Icone de={Confirmar} tamanho="inline" className="mt-1 shrink-0 text-signal-600" />
                <span className="max-w-[58ch] text-corpo text-ink">{ponto}</span>
              </li>
            ))}
          </ul>
        </Card>
      </SecaoDePagina>

      <RodapeDaAula
        idDaAula={item.aula.id}
        titulo={item.aula.titulo}
        cursoSlug={curso.slug}
        cursoTitulo={curso.titulo}
        {...(anterior !== undefined
          ? { anterior: { slug: anterior.aula.slug, titulo: anterior.aula.titulo } }
          : {})}
        {...(proxima !== undefined
          ? { proxima: { slug: proxima.aula.slug, titulo: proxima.aula.titulo } }
          : {})}
      />

      <SecaoDePagina
        titulo="Neste módulo"
        descricao="As outras aulas deste bloco."
        acao={
          <Link href={`/aprender/${curso.slug}`} className={elo}>
            Ver o curso completo
          </Link>
        }
      >
        <ListaDeAulas curso={curso} aulaAtual={item.aula.slug} apenasModuloDe={item.aula.slug} />
      </SecaoDePagina>
    </div>
  );
}
