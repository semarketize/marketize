import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  Botao,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  Metrica,
  NadaPendente,
  SecaoDePagina,
  Selo,
  elo,
} from '@marketize/ui';
import { atividade, inicioDaJanelaDaHome } from '../_dados/atividade';
import { contasPorId } from '../_dados/contas';
import { atendimentos, excecoes } from '../_dados/excecoes';
import { LinhaDeAtividade } from './atividade/LinhaDeAtividade';
import { CartaoDeExcecao } from './CartaoDeExcecao';
import { idadeLegivel } from './idade';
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
/**
 * A fila já vem pronta do banco: só as abertas, da mais antiga para a mais
 * nova, por `order by` e índice. Reordenar aqui seria reordenar duas vezes — e
 * ordenar em memória o que o banco já ordenou é o lugar onde uma paginação
 * futura passa a mentir.
 */

/**
 * O teto da lista da home.
 *
 * A `/` é supervisão, não histórico: ela responde "está tudo normal?" e o
 * histórico inteiro mora em `/atividade`, a um clique. Cinquenta é folga
 * confortável para o número das 24 horas continuar verdadeiro na operação de
 * hoje sem a home virar uma rolagem.
 */
const LIMITE_DA_HOME = 50;

export default async function Fila({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <FilaCarregando />;
  if (estado === 'erro') return <FilaComErro />;
  if (estado === 'vazio') return <FilaVazia />;

  const [ABERTAS, ATENDENDO, ACOES, CONTAS] = await Promise.all([
    excecoes(),
    atendimentos(),
    // **A janela que o número promete.** O texto do cartão diz "nas últimas
    // 24 horas" desde que a tela existe, e com fixture isso era decoração; com
    // o banco, trazer tudo faria o número mentir. O teto está aí porque a
    // lista desenha um cartão por linha: sem ele, um dia movimentado vira uma
    // home de cinquenta cartões.
    atividade({ desde: inicioDaJanelaDaHome(), limite: LIMITE_DA_HOME }),
    contasPorId(),
  ]);

  const maisAntiga = ABERTAS[0];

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
        {/*
          **Troca "Recusadas pela política" por "Em atendimento humano"** no
          terceiro lugar. A política recusando é informação de tendência, e vive
          bem na tela de atividade; conversa parada na mão de alguém tem
          **cliente esperando do outro lado**, e o agente está calado para ele.
          O que cobra vem antes do que descreve.
        */}
        <Metrica
          rotulo="Em atendimento humano"
          valor={String(ATENDENDO.length)}
          apoio={
            ATENDENDO.length > 0
              ? 'o agente está calado nessas conversas'
              : 'nenhuma conversa assumida'
          }
        />
      </section>

      {/*
        **Antes da fila, não depois.** Quem assumiu uma conversa tirou o agente
        dela: enquanto ninguém devolve, aquele cliente está sem a máquina e sem
        a pessoa. É a única coisa na tela onde alguém já está esperando por
        nome, e esquecer de devolver é o modo de falha esperado — tanto que o
        prazo de 24 horas existe para cobri-lo.

        Some quando não há nenhuma: seção vazia permanente ensina a ignorar a
        seção.
      */}
      {ATENDENDO.length > 0 ? (
        <SecaoDePagina
          titulo="Conversas que você assumiu"
          descricao="O agente não responde estes contatos até alguém devolver. Volta sozinho em 24 horas."
        >
          <div className="flex flex-col gap-3">
            {ATENDENDO.map((atendimento) => {
              const conta =
                atendimento.accountId === null ? undefined : CONTAS.get(atendimento.accountId);
              return (
                <Card key={atendimento.id} className="flex flex-wrap items-center gap-4">
                  <Avatar nome={conta?.nome ?? 'Sem conta'} tamanho="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-corpo font-medium text-ink">
                      {conta?.nome ?? 'Quem ainda não se cadastrou'}
                    </p>
                    <p className="truncate text-micro text-muted">
                      {atendimento.operador} assumiu há{' '}
                      {idadeLegivel(horasDesde(atendimento.assumidoEm))} · {atendimento.motivo}
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-3">
                    <Selo tom="pendente">Agente calado</Selo>
                    {atendimento.accountId === null ? null : (
                      <Link href={`/contas/${atendimento.accountId}/conversa`} className={elo}>
                        Abrir a conversa
                      </Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </SecaoDePagina>
      ) : null}

      <SecaoDePagina
        titulo="Precisa de você"
        descricao="Só o que nenhum agente resolve: baixa confiança, erro de plataforma, teto estourado e pedido sem ação mapeada."
      >
        {ABERTAS.length > 0 ? (
          <div className="flex flex-col gap-4">
            {ABERTAS.map((excecao) => (
              <CartaoDeExcecao key={excecao.id} excecao={excecao} contas={CONTAS} />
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

/** Horas inteiras desde um instante, para a mesma régua de idade da fila. */
function horasDesde(quando: Date): number {
  return Math.max(0, Math.floor((Date.now() - quando.getTime()) / 3_600_000));
}
