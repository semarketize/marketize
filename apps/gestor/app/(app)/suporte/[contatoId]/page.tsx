import { filtroDe } from '../../../_dados/conversas';
import { CaixaDoSuporte } from '../CaixaDoSuporte';

export const metadata = { title: 'Conversa · Suporte · Gestor' };

type Parametros = Promise<{ contatoId: string }>;
type Busca = Promise<{ q?: string | string[]; filtro?: string | string[] }>;

/**
 * Uma conversa aberta, com a lista ao lado.
 *
 * O título da aba não leva o nome da pessoa de propósito: o título do
 * navegador aparece em histórico, em lista de abas compartilhada na tela e em
 * captura — e o nome de um cliente não precisa estar em nenhum desses lugares.
 */
export default async function ConversaNoSuporte({
  params,
  searchParams,
}: {
  params: Parametros;
  searchParams: Busca;
}) {
  const [{ contatoId }, { q, filtro }] = await Promise.all([params, searchParams]);
  return (
    <CaixaDoSuporte contatoId={contatoId} busca={primeiro(q)} filtro={filtroDe(primeiro(filtro))} />
  );
}

function primeiro(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? '';
}
