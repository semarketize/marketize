import { AreaCarregando, CartaoDeMidia, Esqueleto, GradeDeCartoes } from '@marketize/ui';

/**
 * As formas de carregamento que as rotas do cliente de fato têm.
 *
 * **Por que um catálogo e não um esqueleto por rota.** O §4 exige que o
 * esqueleto tenha a forma do resultado — não uma barra genérica girando —, e
 * escrever isso à mão em vinte `loading.tsx` produziria vinte arquivos que
 * saem de sincronia com a página no primeiro ajuste de layout. As telas deste
 * app caem em cinco formas; nomear as cinco é o que mantém a promessa
 * cumprível.
 *
 * **Por que existe além do `?estado=carregando`.** Aquilo é andaime: mostra o
 * carregando sob demanda, para comparar os três estados lado a lado durante a
 * revisão. Isto é o que o framework renderiza sozinho enquanto o servidor
 * trabalha — em produção, onde o andaime está vedado. Um não substitui o
 * outro, e até hoje o repositório não tinha nenhum `loading.tsx`.
 */
export type FormaDePagina = 'painel' | 'grade' | 'lista' | 'formulario' | 'detalhe';

export function EsqueletoDePagina({
  forma,
  rotulo,
}: {
  forma: FormaDePagina;
  /** O que está sendo carregado, para quem ouve em vez de ver. */
  rotulo: string;
}) {
  return (
    <AreaCarregando rotulo={rotulo}>
      <div className="flex flex-col gap-12">
        <Titulo />
        {CORPO[forma]}
      </div>
    </AreaCarregando>
  );
}

function Titulo() {
  return (
    <div className="flex flex-col gap-3">
      <Esqueleto className="h-8 w-56 max-w-full" />
      <Esqueleto className="h-4 w-96 max-w-full" />
    </div>
  );
}

function Metricas() {
  return (
    <div className="grade-de-cartoes">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <Esqueleto className="h-4 w-28" />
          <Esqueleto className="h-8 w-36" />
        </div>
      ))}
    </div>
  );
}

function Grade({ quantos = 3 }: { quantos?: number }) {
  return (
    <GradeDeCartoes>
      {Array.from({ length: quantos }, (_, i) => (
        <CartaoDeMidia key={i} titulo="" carregando />
      ))}
    </GradeDeCartoes>
  );
}

const CORPO: Record<FormaDePagina, React.ReactNode> = {
  /** Início: quatro números e uma grade. */
  painel: (
    <>
      <Metricas />
      <Grade quantos={2} />
    </>
  ),
  /** Projetos, criativos, aprender: só a grade domina. */
  grade: <Grade quantos={6} />,
  /** Anúncios, solicitações, cobranças: linhas empilhadas de altura parecida. */
  lista: (
    <div className="flex flex-col gap-4">
      {[0, 1, 2, 3].map((i) => (
        <Esqueleto key={i} className="h-24 w-full rounded-container" />
      ))}
    </div>
  ),
  /** Começar, configurações: campos dentro de um ou dois cartões. */
  formulario: (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <Esqueleto className="h-40 w-full rounded-container" />
      <Esqueleto className="h-56 w-full rounded-container" />
    </div>
  ),
  /** Detalhe de campanha ou projeto: números, depois o corpo. */
  detalhe: (
    <>
      <Metricas />
      <Esqueleto className="h-64 w-full rounded-container" />
    </>
  ),
};
