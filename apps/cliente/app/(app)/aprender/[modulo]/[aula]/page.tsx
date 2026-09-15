import Link from 'next/link';
import {
  Botao,
  CabecalhoDePagina,
  Card,
  Icone,
  Medidor,
  Miniatura,
  SecaoDePagina,
  elo,
} from '@marketize/ui';
import { Avancar, Confirmar, Retomar, Voltar } from '@marketize/ui/icones';
import { AULAS, AULA_ABERTA, imagemFicticia } from '@marketize/fixtures';

export const metadata = { title: `${AULA_ABERTA.titulo} · Marketize` };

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
  await params;

  const concluidas = AULAS.reduce((soma, a) => soma + a.concluidas, 0);
  const total = AULAS.reduce((soma, a) => soma + a.total, 0);

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <Link
        href="/aprender"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600"
      >
        <Icone de={Voltar} tamanho="acao" />
        Todas as aulas
      </Link>

      <CabecalhoDePagina
        titulo={AULA_ABERTA.titulo}
        descricao={`${AULA_ABERTA.modulo} · aula ${AULA_ABERTA.posicao} de ${AULA_ABERTA.total} · ${AULA_ABERTA.duracao}`}
      />

      {/*
        O lugar do vídeo. `Miniatura` com proporção de paisagem reserva o
        espaço exato que o player vai ocupar, então a página não salta quando
        ele carregar (§4) — e enquanto a Fase 10 não chega, a caixa mostra o
        que vai ser em vez de um retângulo mudo.
      */}
      <div className="relative">
        <Miniatura
          src={imagemFicticia(AULA_ABERTA.modulo, 1280, 720)}
          alt={`Capa da aula ${AULA_ABERTA.titulo}`}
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
          <p className="max-w-[62ch] text-corpo text-ink">{AULA_ABERTA.resumo}</p>

          <ul className="flex flex-col gap-3">
            {AULA_ABERTA.pontos.map((ponto) => (
              <li key={ponto} className="flex items-start gap-3">
                <Icone de={Confirmar} tamanho="inline" className="mt-1 shrink-0 text-signal-600" />
                <span className="max-w-[58ch] text-corpo text-ink">{ponto}</span>
              </li>
            ))}
          </ul>
        </Card>
      </SecaoDePagina>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <Botao variante="primaria">Marcar como concluída</Botao>

        <Link href="/aprender" className={elo}>
          <span className="inline-flex items-center gap-2">
            Próxima: {AULA_ABERTA.proxima}
            <Icone de={Avancar} tamanho="acao" />
          </span>
        </Link>
      </div>
    </div>
  );
}
