import Link from 'next/link';
import {
  CabecalhoDePagina,
  Card,
  Icone,
  Medidor,
  Miniatura,
  SecaoDePagina,
  elo,
} from '@marketize/ui';
import { Avancar, Confirmar, Retomar, Voltar } from '@marketize/ui/icones';
import { notFound } from 'next/navigation';
import { AULAS, type Aula as TipoDeAula } from '@marketize/fixtures';
import { MarcarConcluida } from './MarcarConcluida';

/**
 * A aula que o endereço pede — ou nada.
 *
 * Os dois pedaços da URL entram na busca, e não só o último: `slug` sozinho
 * poderia colidir entre módulos, e uma URL com o módulo errado abriria uma
 * aula que não é a daquele caminho. Casar os dois faz o endereço significar
 * exatamente uma coisa.
 */
function acharAula(moduloSlug: string, slug: string): TipoDeAula | undefined {
  return AULAS.find((a) => a.moduloSlug === moduloSlug && a.slug === slug);
}

/**
 * O título da aba seguia a aula errada.
 *
 * Era `metadata` estática apontando para uma aula fixa: qualquer endereço
 * abria uma aba com o mesmo nome, e o link compartilhado no WhatsApp mostrava
 * a prévia de outra aula. Só `generateMetadata` enxerga os parâmetros.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ modulo: string; aula: string }>;
}) {
  const { modulo, aula } = await params;
  const encontrada = acharAula(modulo, aula);

  return { title: encontrada === undefined ? 'Aula · Marketize' : `${encontrada.titulo} · Marketize` };
}

/**
 * `/aprender/{modulo}/{aula}` — fluxo-e-navegacao.md §3, Fase 10.
 *
 * O vídeo abre a tela porque é o conteúdo; o resumo escrito vem logo abaixo
 * porque metade deste público assiste sem som, no balcão, entre um cliente e
 * outro. Escolher um dos dois seria escolher metade das pessoas.
 *
 * O medidor conta a trilha inteira, não a aula: o §3 (Zeigarnik) é sobre o
 * trabalho inacabado que traz a pessoa de volta, e uma barra que zera a cada
 * aula não acumula nada.
 */
export default async function Aula({
  params,
}: {
  params: Promise<{ modulo: string; aula: string }>;
}) {
  const { modulo, aula } = await params;
  const atual = acharAula(modulo, aula);

  // Era `await params;` — os parâmetros eram consumidos e jogados fora, e
  // toda URL renderizava a mesma aula. A rota parecia dinâmica e não era:
  // `/aprender/qualquer/coisa` abria "O que é verba e o que é fee".
  if (atual === undefined) notFound();

  const concluidas = AULAS.reduce((soma, a) => soma + a.concluidas, 0);
  const total = AULAS.reduce((soma, a) => soma + a.total, 0);

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <Link
        href="/aprender"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Todas as aulas
      </Link>

      <CabecalhoDePagina
        titulo={atual.titulo}
        descricao={`${atual.modulo} · aula ${atual.posicao} de ${atual.total} · ${atual.duracao}`}
      />

      {/*
        O lugar do vídeo. `Miniatura` com proporção de paisagem reserva o
        espaço exato que o player vai ocupar, então a página não salta quando
        ele carregar (§4) — e enquanto a Fase 10 não chega, a caixa mostra o
        que vai ser em vez de um retângulo mudo.
      */}
      <div className="relative">
        <Miniatura
          src={atual.capa}
          alt={`Capa da aula ${atual.titulo}`}
          proporcao="paisagem"
        />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="grid size-16 place-items-center rounded-controle bg-paper/90 shadow-dropdown">
            <Icone de={Retomar} tamanho="destaque" className="text-signal-600" />
          </span>
        </div>
      </div>

      <div className="max-w-(--medida-largura-de-cartao)">
        <Medidor
          rotulo="Sua trilha"
          de={concluidas}
          ate={total}
          descricao={`${concluidas} de ${total} aulas`}
        />
      </div>

      <SecaoDePagina
        titulo="O essencial desta aula"
        descricao="Se você não puder assistir agora, isto já resolve."
      >
        <Card className="flex flex-col gap-5">
          <p className="max-w-[62ch] text-corpo text-ink">{atual.resumo}</p>

          <ul className="flex flex-col gap-3">
            {atual.pontos.map((ponto) => (
              <li key={ponto} className="flex items-start gap-3">
                <Icone de={Confirmar} tamanho="inline" className="mt-1 shrink-0 text-signal-600" />
                <span className="max-w-[58ch] text-corpo text-ink">{ponto}</span>
              </li>
            ))}
          </ul>
        </Card>
      </SecaoDePagina>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <MarcarConcluida titulo={atual.titulo} />

        {/* Nem toda aula tem seguinte — a última do módulo não tem, e
            prometer uma "próxima" que não existe é link para lugar nenhum. */}
        {atual.proxima !== undefined ? (
          <Link href="/aprender" className={elo}>
            <span className="inline-flex items-center gap-2">
              Próxima: {atual.proxima}
              <Icone de={Avancar} tamanho="acao" />
            </span>
          </Link>
        ) : (
          <Link href="/aprender" className={elo}>
            <span className="inline-flex items-center gap-2">
              Ver todas as aulas
              <Icone de={Avancar} tamanho="acao" />
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}
