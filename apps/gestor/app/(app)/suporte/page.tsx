import { filtroDe } from '../../_dados/conversas';
import { CaixaDoSuporte } from './CaixaDoSuporte';

export const metadata = { title: 'Suporte · Gestor' };

type Busca = Promise<{ q?: string | string[]; filtro?: string | string[] }>;

/** A lista, sem conversa aberta. No celular é a tela inteira; no computador, a coluna da esquerda. */
export default async function Suporte({ searchParams }: { searchParams: Busca }) {
  const { q, filtro } = await searchParams;
  return <CaixaDoSuporte busca={primeiro(q)} filtro={filtroDe(primeiro(filtro))} />;
}

function primeiro(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? '';
}
