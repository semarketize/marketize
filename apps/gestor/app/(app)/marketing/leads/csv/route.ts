import { csvDosLeads, ehEstado } from '../../../../_dados/leads';

/**
 * O CSV do recorte que está na tela.
 *
 * **Esta rota confere a sessão por conta própria, e isso não é redundância.**
 * Rota de API não passa pelo layout do grupo `(app)` — foi exatamente assim
 * que o furo de autorização de outubro apareceu, com o portão morando só no
 * layout enquanto as server actions entravam por fora dele. Aqui o portão
 * mora em `csvDosLeads`, que devolve `undefined` sem operador na sessão.
 *
 * A auditoria é gravada lá dentro, com ação própria: tirar a lista do prédio
 * é outro evento que ler a tela.
 */
export async function GET(pedido: Request): Promise<Response> {
  const url = new URL(pedido.url);
  const estado = url.searchParams.get('estado');

  const csv = await csvDosLeads({
    origem: url.searchParams.get('origem') ?? undefined,
    etiquetaId: url.searchParams.get('etiqueta') ?? undefined,
    estado: estado !== null && ehEstado(estado) ? estado : undefined,
    busca: url.searchParams.get('busca') ?? undefined,
  });

  if (csv === undefined) {
    // Sem operador na sessão. 404 e não 401: quem não entrou não precisa saber
    // que este endereço existe.
    return new Response('Não encontrado', { status: 404 });
  }

  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="leads-${hoje}.csv"`,
      // Lista de pessoas não fica em cache de lugar nenhum.
      'Cache-Control': 'no-store',
    },
  });
}
