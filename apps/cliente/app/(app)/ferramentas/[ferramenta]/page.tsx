import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { EmBreve } from '../../EmBreve';
import { FERRAMENTAS, acharFerramenta } from '../ferramentas';

/**
 * Uma rota para as cinco ferramentas da categoria "Marketize Tools".
 *
 * Dinâmica e não cinco arquivos: as telas são idênticas em estrutura e só
 * mudam de texto, e cinco cópias divergiriam na primeira vez que alguém
 * ajustasse uma delas. Quando uma ferramenta nascer de verdade, ela ganha rota
 * própria e sai desta lista — é assim que esta rota encolhe sozinha até
 * desaparecer.
 */
export function generateStaticParams() {
  return FERRAMENTAS.map((ferramenta) => ({ ferramenta: ferramenta.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ferramenta: string }>;
}): Promise<Metadata> {
  const { ferramenta: slug } = await params;
  const ferramenta = acharFerramenta(slug);

  // Título honesto: quem salva a aba precisa reconhecer o que é, e "em breve"
  // faz parte do que a tela é.
  return { title: ferramenta ? `${ferramenta.nome} · Marketize` : 'Marketize' };
}

export default async function PaginaDaFerramenta({
  params,
}: {
  params: Promise<{ ferramenta: string }>;
}) {
  const { ferramenta: slug } = await params;
  const ferramenta = acharFerramenta(slug);

  // Slug desconhecido cai no 404 da superfície, que nomeia o que não foi
  // encontrado (§10). Sem isto, `/ferramentas/qualquer-coisa` renderizaria uma
  // tela de "em breve" para uma ferramenta que nunca foi anunciada.
  if (ferramenta === undefined) notFound();

  return (
    <EmBreve
      nome={ferramenta.nome}
      promessa={ferramenta.promessa}
      enquantoIsso={ferramenta.enquantoIsso}
      icone={ferramenta.icone}
    />
  );
}
