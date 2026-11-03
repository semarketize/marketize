import { notFound } from 'next/navigation';
import { CabecalhoDePagina, Icone, cn } from '@marketize/ui';
import { Conversa } from '@marketize/ui/icones';
import type { FiltroDoSuporte } from '@marketize/core/dominio';
import { conversaAberta, listaDoSuporte, novidade } from '../../_dados/conversas';
import { AtualizarSozinho } from './AtualizarSozinho';
import { BuscaEFiltros } from './BuscaEFiltros';
import { ListaDeConversas } from './ListaDeConversas';
import { PainelDaConversa } from './PainelDaConversa';

/**
 * A aba Suporte, em duas colunas — a lista à esquerda, a conversa à direita,
 * como o WhatsApp Web.
 *
 * **As duas rotas (`/suporte` e `/suporte/[contatoId]`) montam esta mesma
 * peça.** Um `layout.tsx` com a lista pareceria o encaixe natural, mas layout
 * não recebe a busca da URL — e a busca é metade da lista.
 *
 * No celular cabe uma coluna só: sem conversa aberta, a lista; com conversa, a
 * conversa, com "Voltar às conversas" no topo. Um breakpoint só, o `amplo`
 * (design-system §1.6).
 */
export async function CaixaDoSuporte({
  contatoId,
  busca,
  filtro,
}: {
  contatoId?: string | undefined;
  busca: string;
  filtro: FiltroDoSuporte;
}) {
  const [lista, conversa, carimbo] = await Promise.all([
    listaDoSuporte({ filtro, busca: busca === '' ? undefined : busca }),
    contatoId === undefined ? undefined : conversaAberta(contatoId),
    novidade(),
  ]);
  if (contatoId !== undefined && conversa === undefined) notFound();

  const parametros = new URLSearchParams();
  if (busca !== '') parametros.set('q', busca);
  if (filtro !== 'todas') parametros.set('filtro', filtro);
  const consulta = parametros.toString();
  const voltarPara = consulta === '' ? '/suporte' : `/suporte?${consulta}`;

  return (
    <div className="flex flex-col gap-6">
      <CabecalhoDePagina
        titulo="Suporte"
        descricao="Toda conversa do agente no WhatsApp — de cliente, de quem ainda não se cadastrou e de número bloqueado."
      />

      <div
        className={cn(
          'grid overflow-hidden rounded-container border border-line bg-paper',
          'amplo:h-[calc(100dvh-11rem)] amplo:min-h-[34rem]',
          'amplo:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]',
        )}
      >
        <section
          aria-label="Conversas"
          className={cn(
            'min-h-0 flex-col border-line amplo:flex amplo:border-r',
            conversa === undefined ? 'flex' : 'hidden',
          )}
        >
          <BuscaEFiltros
            busca={busca}
            filtro={filtro}
            contagem={lista?.contagem ?? CONTAGEM_VAZIA}
          />
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ListaDeConversas
              conversas={lista?.conversas ?? []}
              ativa={contatoId}
              consulta={consulta}
              buscando={busca !== '' || filtro !== 'todas'}
            />
          </div>
        </section>

        <section
          aria-label="Conversa aberta"
          className={cn('min-h-0 flex-col', conversa === undefined ? 'hidden amplo:flex' : 'flex')}
        >
          {conversa === undefined ? (
            <div className="flex flex-1 items-center justify-center px-6">
              <div className="flex max-w-[44ch] flex-col items-center gap-3 text-center">
                <Icone de={Conversa} tamanho="destaque" className="text-muted" />
                <p className="text-corpo font-medium text-ink">Escolha uma conversa</p>
                <p className="text-apoio text-muted">
                  Ela aparece aqui com as marcas de quando a pessoa pediu alguém da equipe, quando
                  alguém assumiu e quando voltou ao agente.
                </p>
              </div>
            </div>
          ) : (
            <PainelDaConversa conversa={conversa} voltarPara={voltarPara} />
          )}
        </section>
      </div>

      <AtualizarSozinho carimbo={carimbo} />
    </div>
  );
}

const CONTAGEM_VAZIA: Record<FiltroDoSuporte, number> = {
  todas: 0,
  pediram_gente: 0,
  com_a_equipe: 0,
  suspeitos: 0,
  clientes: 0,
  sem_cadastro: 0,
  bloqueados: 0,
};
