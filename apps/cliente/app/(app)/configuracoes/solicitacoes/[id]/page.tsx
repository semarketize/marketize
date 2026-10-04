import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BlocoDaEquipe,
  BlocoDoAgente,
  Card,
  CabecalhoDePagina,
  EstadoVazio,
  Icone,
  LinhaDoTempo,
  Selo,
  elo,
  type EventoDaLinha,
} from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { conta } from '../../../../_dados/negocio';
import { solicitacoes } from '../../../../_dados/solicitacoes';
import { type Solicitacao } from '@marketize/core/dominio';

/**
 * §11 — o deep link de devolutiva.
 *
 * É a única entrada lateral do cliente que não tinha onde aterrissar. Quando
 * a equipe responde um pedido, o aviso por e-mail e a notificação do painel
 * precisam abrir **aquele** pedido, não a lista — mandar para a lista obriga a
 * pessoa a reencontrar o que ela acabou de ser avisada que mudou.
 *
 * **A regra geral do §11 vale aqui:** "link obsoleto nunca dá erro; mostra o
 * estado atual e oferece a ação que faz sentido agora". Um id que não existe
 * mais cai no `notFound`, que na prática é o que sobra quando não há estado
 * nenhum a mostrar. Um pedido de outra conta é tratado igual, e de propósito:
 * dizer "existe, mas não é seu" confirmaria a existência do pedido alheio.
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const solicitacao = await acharSolicitacao(id);

  return {
    title:
      solicitacao === undefined
        ? 'Solicitação · Marketize'
        : `${solicitacao.tipo} · Solicitações · Marketize`,
  };
}

/**
 * Filtra pela conta antes de achar pelo id.
 *
 * Sobre fixtures isso é só correção de tela; com banco, é a mesma regra que a
 * RLS impõe no motor. Escrever na ordem certa desde agora evita que a versão
 * com dado real nasça de um `find` por id solto, que é como vazamento entre
 * contas acontece.
 */
async function acharSolicitacao(id: string): Promise<Solicitacao | undefined> {
  const [daConta, todas] = await Promise.all([conta(), solicitacoes()]);
  return todas.filter((s) => s.contaId === daConta.id).find((s) => s.id === id);
}

export default async function DetalheDaSolicitacao({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const solicitacao = await acharSolicitacao(id);

  if (solicitacao === undefined) notFound();

  const respondida = solicitacao.estado !== 'pendente';

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <Link
        href="/configuracoes/solicitacoes"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Todas as solicitações
      </Link>

      <CabecalhoDePagina
        titulo={solicitacao.tipo}
        descricao={`Aberta em ${solicitacao.abertaEm}`}
        acao={
          solicitacao.estado === 'pendente' ? (
            <Selo tom="pendente">Aguardando resposta</Selo>
          ) : solicitacao.estado === 'aprovado' ? (
            <Selo tom="aprovado">Atendida</Selo>
          ) : (
            <Selo tom="rejeitado">Não atendida</Selo>
          )
        }
      />

      <Card className="flex flex-col gap-3">
        <h2 className="text-titulo-de-card font-medium text-ink">O que você pediu</h2>
        <p className="text-corpo text-ink">{solicitacao.descricao}</p>
      </Card>

      {/*
        Dois blocos diferentes para duas devolutivas diferentes — a mesma
        regra da lista. Usar a caixa de atribuição de IA para uma pessoa diria
        que alguém da equipe é um agente, e atribuição errada é pior que
        atribuição ausente: afirma algo falso sobre quem decidiu (§4).
      */}
      {solicitacao.devolutiva !== undefined ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-secao font-semibold text-ink">A resposta</h2>
          {solicitacao.automatica ? (
            <BlocoDoAgente agente="Gestor de Mídia">{solicitacao.devolutiva}</BlocoDoAgente>
          ) : (
            <BlocoDaEquipe>{solicitacao.devolutiva}</BlocoDaEquipe>
          )}
        </section>
      ) : (
        <EstadoVazio
          titulo="Ainda estamos olhando"
          descricao="A promessa é responder em menos de 4 horas úteis. Quando a resposta sair, ela aparece aqui e você recebe um aviso no painel."
          acao={
            <Link href="/configuracoes/solicitacoes" className={elo}>
              Ver os outros pedidos
            </Link>
          }
        />
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-secao font-semibold text-ink">O caminho do pedido</h2>
        <LinhaDoTempo
          rotulo="Histórico deste pedido"
          eventos={linhaDoTempo(solicitacao, respondida)}
        />
      </section>
    </div>
  );
}

/**
 * O tom não é decoração: ele é a atribuição do §4, e errar aqui diria que uma
 * pessoa da equipe é um agente. `pessoa` para o que o cliente e a equipe
 * fizeram, `agente` para o que a máquina resolveu, `bloqueado` para o pedido
 * que não foi atendido — a recusa é um desfecho, não um erro de sistema.
 */
function linhaDoTempo(solicitacao: Solicitacao, respondida: boolean): EventoDaLinha[] {
  const eventos: EventoDaLinha[] = [
    {
      id: 'aberto',
      titulo: 'Você abriu o pedido',
      quando: solicitacao.abertaEm,
      detalhe: solicitacao.descricao,
      tom: 'pessoa',
    },
  ];

  if (respondida) {
    eventos.push({
      id: 'respondido',
      titulo: solicitacao.automatica ? 'O agente resolveu' : 'A equipe respondeu',
      quando: solicitacao.abertaEm,
      ...(solicitacao.devolutiva !== undefined ? { detalhe: solicitacao.devolutiva } : {}),
      tom:
        solicitacao.estado === 'rejeitado'
          ? 'bloqueado'
          : solicitacao.automatica
            ? 'agente'
            : 'pessoa',
    });
  } else {
    eventos.push({
      id: 'na-fila',
      titulo: 'Na fila da equipe',
      quando: 'agora',
      detalhe: 'Alguém lê, responde por escrito, e a resposta fica guardada aqui.',
      tom: 'sistema',
    });
  }

  return eventos;
}
