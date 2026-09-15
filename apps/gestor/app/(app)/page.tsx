import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  Botao,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  Icone,
  Metrica,
  NadaPendente,
  SecaoDePagina,
  Selo,
  elo,
} from '@marketize/ui';
import { Prazo, Ver } from '@marketize/ui/icones';
import { CONTAS, SOLICITACOES, type Solicitacao } from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../_dev/estado';

export const metadata = { title: 'Fila · Gestor' };

/**
 * A home do gestor é a fila, ordenada por idade decrescente (ADR-0007 §6).
 *
 * Job to be done: "Esvaziar a fila sem errar de conta." Duas metades, e as
 * duas importam — velocidade contra a promessa de mediana abaixo de 4 horas
 * úteis, e precisão de contexto, porque errar de conta é o risco operacional
 * mais caro do produto (ADR-0002).
 *
 * Por isso cada card da fila nomeia a conta **com avatar e segmento**, não só
 * com o texto do pedido: o operador salta de conta em conta o dia inteiro, e a
 * identidade precisa estar no card que ele está lendo, não numa migalha acima.
 */
const ABERTAS = [...SOLICITACOES]
  .filter((s) => s.estado === 'pendente')
  .sort((a, b) => b.idadeEmHoras - a.idadeEmHoras);

function contaDe(id: string) {
  return CONTAS.find((c) => c.id === id);
}

function idadeLegivel(horas: number): string {
  if (horas < 24) return `${horas}h`;
  return `${Math.floor(horas / 24)}d`;
}

export default async function Fila({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <FilaCarregando />;
  if (estado === 'erro') return <FilaComErro />;
  if (estado === 'vazio') return <FilaVazia />;

  const maisAntiga = ABERTAS[0];

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Fila"
        descricao="Ordenada pela mais antiga. A promessa é mediana abaixo de 4 horas úteis."
      />

      {/*
        Um número domina: a idade da mais antiga. É o único que pode quebrar a
        promessa. Os outros dois ficam em peso menor de propósito — dar peso
        igual aos três daria a mesma importância à contagem, que sozinha não
        decide nada.
      */}
      <section aria-label="Estado da fila" className="grade-de-cartoes">
        <Metrica
          rotulo="Solicitação mais antiga"
          valor={maisAntiga !== undefined ? idadeLegivel(maisAntiga.idadeEmHoras) : '—'}
          apoio="limite de 4h úteis"
          variacao="1h"
          sentido="subiu"
          leitura="ruim"
        />
        <Metrica rotulo="Abertas" valor={String(ABERTAS.length)} apoio="aguardando decisão" />
        <Metrica rotulo="Mediana de hoje" valor="2h 40min" apoio="dentro da promessa" />
      </section>

      <SecaoDePagina
        titulo="Aguardando decisão"
        descricao="A mais antiga no topo. Cada card nomeia a conta antes do pedido."
      >
        <div className="flex flex-col gap-4">
          {ABERTAS.map((solicitacao) => (
            <CardDeDecisao key={solicitacao.id} solicitacao={solicitacao} />
          ))}
        </div>
      </SecaoDePagina>
    </div>
  );
}

/**
 * O `DecisionCard` do §7 — a coisa marcante da tela (§3, Von Restorff).
 *
 * A ação destrutiva ("Recusar") fica separada da construtiva por um vão, não
 * adjacente: o §3 (Fitts) proíbe vizinhança entre destrutiva e primária, e
 * quem está com pressa clica no que pesa mais.
 */
function CardDeDecisao({ solicitacao }: { solicitacao: Solicitacao }) {
  const conta = contaDe(solicitacao.contaId);
  const atrasada = solicitacao.idadeEmHoras > 4;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar nome={conta?.nome ?? 'Conta'} tamanho="sm" />
        <div className="min-w-0">
          <p className="truncate text-corpo font-medium text-ink">{conta?.nome}</p>
          <p className="truncate text-micro text-muted">
            {conta?.segmento} · {conta?.cidade}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-3">
          {atrasada ? (
            <Selo tom="rejeitado">Fora da promessa</Selo>
          ) : (
            <Selo tom="pendente">Dentro do prazo</Selo>
          )}
          <span className="inline-flex items-center gap-1.5 text-apoio text-muted tabular-nums">
            <Icone de={Prazo} tamanho="inline" />
            {idadeLegivel(solicitacao.idadeEmHoras)}
          </span>
        </div>
      </div>

      <div className="border-l-2 border-line pl-4">
        <p className="text-micro font-medium text-muted">{solicitacao.tipo}</p>
        <p className="mt-1 max-w-[68ch] text-corpo text-ink">{solicitacao.descricao}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Botao variante="primaria">Aprovar</Botao>
        <Link href="/contas" className={elo}>
          <span className="inline-flex items-center gap-1.5">
            <Icone de={Ver} tamanho="acao" />
            Abrir a conta
          </span>
        </Link>

        {/* O vão empurra a destrutiva para longe da primária (§3, Fitts). */}
        <div className="ml-auto">
          <Botao variante="perigo">Recusar</Botao>
        </div>
      </div>
    </Card>
  );
}

function FilaVazia() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <CabecalhoDePagina
        titulo="Fila"
        descricao="Ordenada pela mais antiga. A promessa é mediana abaixo de 4 horas úteis."
      />

      {/*
        Fila vazia é boa notícia, e o §4 separa relato de convite: sem caixa,
        sem ação primária. Dar a ela o mesmo peso de um estado vazio de cliente
        transformaria "nada pendente" em "algo faltando".
      */}
      <NadaPendente
        titulo="Fila vazia"
        descricao="Nenhuma solicitação aguardando decisão. Quando um cliente pedir algo, pelo painel ou pelo WhatsApp, aparece aqui com a mais antiga no topo."
        saida={
          <Link href="/contas" className={elo}>
            Ver as contas
          </Link>
        }
      />
    </div>
  );
}

function FilaCarregando() {
  return (
    <AreaCarregando rotulo="Carregando a fila">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-24" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>

        <div className="grade-de-cartoes">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Esqueleto className="h-4 w-36" />
              <Esqueleto className="h-8 w-24" />
            </div>
          ))}
        </div>

        {[0, 1].map((i) => (
          <Esqueleto key={i} className="h-40 w-full rounded-container" />
        ))}
      </div>
    </AreaCarregando>
  );
}

function FilaComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Fila" />

      {/*
        Erro no painel de operação precisa dizer o que **não** parou: o
        operador tem de saber se a promessa de 4h ainda está correndo.
      */}
      <Alerta tom="erro">
        Não consegui carregar a fila. As solicitações continuam chegando e o relógio da promessa
        continua correndo — o que falhou é a leitura desta tela.
      </Alerta>

      <div className="flex flex-wrap items-center gap-4">
        <Botao variante="primaria">Tentar de novo</Botao>
        <Link href="/auditoria" className={elo}>
          Ver a auditoria
        </Link>
      </div>
    </div>
  );
}
