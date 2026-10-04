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
import { atividade } from '../_dados/atividade';
import { contasPorId } from '../_dados/contas';
import { solicitacoes } from '../_dados/solicitacoes';
import { type Conta, type Solicitacao } from '@marketize/core/dominio';
import { LinhaDeAtividade } from './atividade/LinhaDeAtividade';
import { lerEstado, type PropsDePagina } from '../_dev/estado';

export const metadata = { title: 'Supervisão · Gestor' };

/**
 * A home do gestor é **supervisão**, não despacho — ADR-0010 §7.
 *
 * O job mudou junto com a política. Era "esvaziar a fila sem errar de conta";
 * agora é **"está tudo normal?"**, com a fila como o que sobrou dela: só
 * exceção. Com o nível 2 do ADR-0010, o pedido comum do cliente executa sem
 * passar por aqui, e aprovar pedido a pedido era custo linear no número de
 * clientes.
 *
 * **Exceção primeiro, atividade depois.** A ordem não é cronológica: o que
 * espera decisão tem prazo atrelado e o resto não tem. É o mesmo argumento de
 * primazia que põe a Fila no topo do menu (§5.2).
 *
 * Cada card de exceção nomeia a conta **com avatar e segmento**, não só com o
 * texto do pedido: o operador salta de conta em conta o dia inteiro, e errar
 * de conta é o risco operacional mais caro do produto (ADR-0002).
 */
/**
 * A fila, da mais antiga para a mais nova.
 *
 * Nessa ordem porque a promessa é de 4 horas úteis e quem está esperando mais
 * é quem está mais perto de furá-la. Ordenar pela mais recente faria a tela
 * mostrar o que acabou de chegar e esconder o que já está atrasado.
 */
function filaDe(todas: Solicitacao[]): Solicitacao[] {
  return todas
    .filter((s) => s.estado === 'pendente')
    .sort((a, b) => b.idadeEmHoras - a.idadeEmHoras);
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

  const [TODAS, ACOES, CONTAS] = await Promise.all([solicitacoes(), atividade(), contasPorId()]);

  const ABERTAS = filaDe(TODAS);
  const maisAntiga = ABERTAS[0];
  const bloqueadas = ACOES.filter((a) => a.desfecho === 'bloqueada').length;

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Supervisão"
        descricao="O que os agentes estão fazendo na carteira, e o que precisa de você."
      />

      {/*
        Os números respondem "está tudo normal?", que é a pergunta da tela. O
        que espera decisão vem primeiro porque é o único com prazo atrelado —
        os outros descrevem, não cobram.
      */}
      <section aria-label="Estado da operação" className="grade-de-cartoes">
        <Metrica
          rotulo="Precisa de você"
          valor={String(ABERTAS.length)}
          apoio={
            maisAntiga !== undefined
              ? `mais antiga há ${idadeLegivel(maisAntiga.idadeEmHoras)}`
              : 'nada esperando'
          }
        />
        <Metrica
          rotulo="Os agentes fizeram"
          valor={String(ACOES.length)}
          apoio="ações nas últimas 24 horas"
        />
        <Metrica
          rotulo="Recusadas pela política"
          valor={String(bloqueadas)}
          apoio={bloqueadas > 0 ? 'viraram sugestão ou exceção' : 'nenhuma'}
        />
      </section>

      <SecaoDePagina
        titulo="Precisa de você"
        descricao="Só o que nenhum agente resolve: baixa confiança, erro de plataforma, teto estourado e pedido sem ação mapeada."
      >
        {ABERTAS.length > 0 ? (
          <div className="flex flex-col gap-4">
            {ABERTAS.map((solicitacao) => (
              <CardDeDecisao key={solicitacao.id} solicitacao={solicitacao} contas={CONTAS} />
            ))}
          </div>
        ) : (
          <NadaPendente
            titulo="Nada esperando decisão"
            descricao="Os agentes estão dando conta. O que eles fizeram aparece abaixo."
          />
        )}
      </SecaoDePagina>

      {/*
        A atividade é o corpo da tela, não um anexo: é ela que responde "está
        tudo normal?". Reaproveita a linha da tela de atividade — duas cópias
        de uma linha que audita decisão de máquina sobre verba de cliente é
        como uma delas para de mostrar o desfecho bloqueado.
      */}
      <SecaoDePagina
        titulo="O que os agentes fizeram"
        descricao="Da mais recente para a mais antiga, em todas as contas."
        acao={
          <Link href="/atividade" className={elo}>
            Ver o histórico completo
          </Link>
        }
      >
        <div className="flex flex-col gap-4">
          {ACOES.map((entrada) => (
            <LinhaDeAtividade key={entrada.id} entrada={entrada} contas={CONTAS} />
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
function CardDeDecisao({
  solicitacao,
  contas,
}: {
  solicitacao: Solicitacao;
  contas: ReadonlyMap<string, Conta>;
}) {
  const conta = contas.get(solicitacao.contaId);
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
        titulo="Supervisão"
        descricao="O que os agentes estão fazendo na carteira, e o que precisa de você."
      />

      {/*
        Nada esperando é boa notícia, e o §4 separa relato de convite: sem
        caixa, sem ação primária. Dar a isto o mesmo peso de um estado vazio de
        cliente transformaria "está tudo normal" em "algo faltando".

        E o texto mudou junto com a política: com o ADR-0010, a ausência de
        exceção deixou de significar "ninguém pediu nada" e passou a significar
        "os agentes deram conta do que pediram" — que é o desfecho esperado,
        não a exceção.
      */}
      <NadaPendente
        titulo="Nada esperando decisão"
        descricao="Os agentes estão dando conta do que os clientes pediram. Só chega aqui o que nenhum deles resolve — baixa confiança, erro de plataforma, teto estourado ou pedido sem ação mapeada."
        saida={
          <Link href="/atividade" className={elo}>
            Ver o que eles fizeram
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
      <CabecalhoDePagina titulo="Supervisão" />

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
