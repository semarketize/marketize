import Link from 'next/link';
import {
  CabecalhoDePagina,
  Icone,
  Metrica,
  NadaPendente,
  Selo,
  Tabela,
  elo,
  type ColunaDeTabela,
} from '@marketize/ui';
import { Baixar } from '@marketize/ui/icones';
import { conversaCom } from '@marketize/core/conversa';
import {
  ehEstado,
  etiquetas as listarEtiquetas,
  leads as listarLeads,
  origens as listarOrigens,
  ROTULO_DO_ESTADO,
  TOM_DO_ESTADO,
  type LeadNaTela,
} from '../../../_dados/leads';
import { Filtros, enderecoDe, type Recorte } from './Filtros';

export const metadata = { title: 'Leads · Gestor' };

/**
 * O CRM — quem se cadastrou nas páginas de captação.
 *
 * **A tela é feita para um trabalho só: decidir com quem falar, e falar.** Por
 * isso o telefone é um link que abre a conversa, e não texto a copiar; por
 * isso a situação no funil é coluna e não detalhe escondido; e por isso o
 * primeiro recorte oferecido é por situação, que é a pergunta de quem abre a
 * lista na segunda-feira depois da feira.
 *
 * Nada aqui é exemplo. São pessoas que deixaram o número num estande.
 */
const COLUNAS: Array<ColunaDeTabela<LeadNaTela>> = [
  {
    chave: 'quem',
    rotulo: 'Quem',
    celula: (lead) => (
      <Link href={`/marketing/leads/${lead.id}`} className="group block rounded-campo foco-visivel">
        <span className="block truncate font-medium text-ink group-hover:text-signal-700">
          {lead.nome}
        </span>
        <span className="block truncate text-micro text-muted">
          {lead.negocio} · {lead.segmento}
        </span>
      </Link>
    ),
  },
  {
    chave: 'telefone',
    rotulo: 'WhatsApp',
    celula: (lead) => (
      /*
        **O número é o botão de falar, e não um texto para copiar.** O trabalho
        desta tela termina numa conversa; obrigar a selecionar, copiar, abrir o
        WhatsApp e colar é o atrito que faz a lista não ser trabalhada.
      */
      <a
        href={conversaCom(lead.telefone, `Oi, ${primeiro(lead.nome)}! Aqui é da Marketize.`)}
        target="_blank"
        rel="noreferrer noopener"
        className={`${elo} tabular-nums`}
      >
        {lead.telefoneLegivel}
      </a>
    ),
  },
  {
    chave: 'listas',
    rotulo: 'Listas',
    secundaria: true,
    celula: (lead) => (
      <span className="flex flex-wrap gap-1.5">
        {lead.etiquetas.map((e) => (
          <Selo key={e.id} tom={tomDaEtiqueta(e.cor)}>
            {e.nome}
          </Selo>
        ))}
      </span>
    ),
  },
  {
    chave: 'estado',
    rotulo: 'Situação',
    celula: (lead) => <Selo tom={TOM_DO_ESTADO[lead.estado]}>{ROTULO_DO_ESTADO[lead.estado]}</Selo>,
  },
  {
    chave: 'quando',
    rotulo: 'Entrou',
    secundaria: true,
    celula: (lead) => <span className="tabular-nums">{lead.quando}</span>,
  },
];

export default async function Leads({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const estadoBruto = umValor(params['estado']);

  const recorte: Recorte = {
    origem: umValor(params['origem']),
    etiqueta: umValor(params['etiqueta']),
    estado: estadoBruto !== undefined && ehEstado(estadoBruto) ? estadoBruto : undefined,
    busca: umValor(params['busca']),
  };

  const [LEADS, ETIQUETAS, ORIGENS] = await Promise.all([
    listarLeads({
      origem: recorte.origem,
      etiquetaId: recorte.etiqueta,
      estado: recorte.estado,
      busca: recorte.busca,
    }),
    listarEtiquetas(),
    listarOrigens(),
  ]);

  const filtrando =
    recorte.origem !== undefined ||
    recorte.etiqueta !== undefined ||
    recorte.estado !== undefined ||
    (recorte.busca !== undefined && recorte.busca !== '');

  // Os números são do recorte que está na tela, não da base inteira: um
  // cartão que conta outra coisa do que a tabela mostra é um cartão que faz
  // duvidar dos dois.
  const porEstado = {
    lead: LEADS.filter((l) => l.estado === 'lead').length,
    falou: LEADS.filter((l) => l.estado === 'falou').length,
    cliente: LEADS.filter((l) => l.estado === 'cliente').length,
  };

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Leads"
        descricao="Quem deixou contato nas páginas de captação. Abrir e exportar esta lista grava na auditoria."
      />

      {LEADS.length > 0 ? (
        <section aria-label="Resumo dos leads" className="grade-de-cartoes">
          <Metrica
            rotulo="Leads"
            valor={String(LEADS.length)}
            apoio={filtrando ? 'neste recorte' : 'no total'}
          />
          <Metrica
            rotulo="Só se cadastraram"
            valor={String(porEstado.lead)}
            apoio="ainda não falaram"
          />
          <Metrica rotulo="Já falaram" valor={String(porEstado.falou)} apoio="com o agente" />
          <Metrica
            rotulo="Viraram cliente"
            valor={String(porEstado.cliente)}
            apoio="com conta aberta"
          />
        </section>
      ) : null}

      <div className="flex flex-col gap-4">
        <Filtros recorte={recorte} origens={ORIGENS} etiquetas={ETIQUETAS} />

        {LEADS.length > 0 ? (
          <div className="flex justify-end">
            {/*
              **Link e não botão.** O arquivo vem de uma rota que devolve o
              CSV, então o navegador baixa sozinho e nada disto precisa de
              JavaScript. A rota confere a sessão por conta própria: rota de
              API não passa pelo layout, e foi exatamente assim que o furo de
              autorização apareceu em outubro.
            */}
            <a
              href={enderecoDe(recorte, '/marketing/leads/csv')}
              className="alvo-de-toque inline-flex h-9 items-center gap-2 rounded-controle border border-line-strong bg-paper px-3 text-apoio text-ink hover:bg-mist foco-visivel"
            >
              <Icone de={Baixar} tamanho="acao" />
              Exportar {LEADS.length} {LEADS.length === 1 ? 'lead' : 'leads'} em CSV
            </a>
          </div>
        ) : null}
      </div>

      <Tabela
        rotulo="Leads de captação"
        colunas={COLUNAS}
        itens={LEADS}
        chaveDe={(l) => l.id}
        vazio={
          filtrando ? (
            <NadaPendente
              titulo="Nenhum lead neste recorte"
              descricao="Os filtros acima não deixaram nada. Tire um deles para ver mais."
              saida={
                <Link href="/marketing/leads" className={elo}>
                  Ver todos os leads
                </Link>
              }
            />
          ) : (
            <NadaPendente
              titulo="Nenhum lead ainda"
              descricao="O primeiro aparece aqui assim que alguém preencher uma página de captação."
            />
          )
        }
      />
    </div>
  );
}

function umValor(bruto: string | string[] | undefined): string | undefined {
  return typeof bruto === 'string' && bruto !== '' ? bruto : undefined;
}

function primeiro(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

/** A cor da etiqueta já sai do conjunto fechado do `Selo` (migration 0012). */
function tomDaEtiqueta(
  cor: string,
): 'neutro' | 'pendente' | 'aprovado' | 'rejeitado' | 'automatico' {
  const conhecidas = ['neutro', 'pendente', 'aprovado', 'rejeitado', 'automatico'] as const;
  return conhecidas.find((c) => c === cor) ?? 'neutro';
}
