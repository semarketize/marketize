import Link from 'next/link';
import {
  CabecalhoDePagina,
  Card,
  NadaPendente,
  SecaoDePagina,
  Selo,
  TituloDeCard,
  elo,
} from '@marketize/ui';
import type { Solicitacao } from '@marketize/core/dominio';
import { carregarConta } from '../dados';
import { solicitacoesDaConta } from '../../../../_dados/solicitacoes';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Solicitações · ${conta.nome} · Gestor` };
}

/**
 * O histórico de solicitações da conta — fluxo-e-navegacao.md §3.
 *
 * **Linha do tempo e não tabela**, ao contrário da fila global. A fila
 * responde "o que eu atendo agora" e compara itens entre si: tabela. Esta
 * responde "o que já aconteceu com este cliente" e se lê em ordem, com a
 * devolutiva junto do pedido — que é a única forma de entender por que algo
 * foi recusado.
 */
export default async function SolicitacoesDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const solicitacoes = await solicitacoesDaConta(conta.id);

  const pendentes = solicitacoes.filter((s) => s.estado === 'pendente');
  const resolvidas = solicitacoes.filter((s) => s.estado !== 'pendente');

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Solicitações"
        descricao={`Tudo que ${conta.nome} já pediu, com o que foi respondido.`}
        acao={
          <Link href="/" className={elo}>
            Ver a fila completa
          </Link>
        }
      />

      {solicitacoes.length === 0 ? (
        <NadaPendente
          titulo="Nenhuma solicitação"
          descricao="Este cliente nunca pediu nada. Não é sinal de problema — a maioria das contas ativas passa meses sem abrir uma."
        />
      ) : (
        <>
          {/*
            Pendentes em seção própria e antes, mesmo quebrando a ordem
            cronológica: é o único grupo com prazo atrelado, e misturá-lo ao
            histórico obrigaria a varrer a lista inteira para achar o que
            ainda espera resposta.
          */}
          {pendentes.length > 0 ? (
            <SecaoDePagina
              titulo="Esperando resposta"
              descricao="Com prazo correndo desde a abertura."
            >
              <div className="flex flex-col gap-4">
                {pendentes.map((s) => (
                  <CartaoDeSolicitacao key={s.id} solicitacao={s} />
                ))}
              </div>
            </SecaoDePagina>
          ) : null}

          <SecaoDePagina
            titulo="Histórico"
            descricao={
              resolvidas.length > 0
                ? 'Da mais recente para a mais antiga.'
                : 'Nada resolvido ainda.'
            }
          >
            {resolvidas.length > 0 ? (
              <div className="flex flex-col gap-4">
                {resolvidas.map((s) => (
                  <CartaoDeSolicitacao key={s.id} solicitacao={s} />
                ))}
              </div>
            ) : (
              <NadaPendente
                titulo="Nada resolvido ainda"
                descricao="As solicitações desta conta continuam todas abertas."
              />
            )}
          </SecaoDePagina>
        </>
      )}
    </div>
  );
}

function CartaoDeSolicitacao({ solicitacao }: { solicitacao: Solicitacao }) {
  const { estado, idadeEmHoras } = solicitacao;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <TituloDeCard como="h3">{solicitacao.tipo}</TituloDeCard>

        {estado === 'pendente' ? (
          <Selo tom="pendente">Aberta há {idadeEmHoras} h</Selo>
        ) : estado === 'aprovado' ? (
          <Selo tom="aprovado">Aprovada</Selo>
        ) : (
          <Selo tom="rejeitado">Recusada</Selo>
        )}

        {/* Quem abriu importa: uma solicitação automática é o agente pedindo
            permissão, e ela se lê diferente de um pedido do cliente. */}
        {solicitacao.automatica ? <Selo tom="automatico">Aberta pelo agente</Selo> : null}

        <span className="ml-auto text-micro text-muted">{solicitacao.abertaEm}</span>
      </div>

      <p className="max-w-[68ch] text-corpo text-ink">{solicitacao.descricao}</p>

      {/*
        A devolutiva colada no pedido, não numa coluna separada. "Por que isso
        foi recusado" é a pergunta que traz o operador a esta tela, e a
        resposta a dois cliques de distância vira uma ligação para o suporte.
      */}
      {solicitacao.devolutiva !== undefined ? (
        <div className="rounded-campo bg-mist px-4 py-3">
          <p className="text-micro font-medium text-muted">O que foi respondido</p>
          <p className="mt-1 max-w-[68ch] text-corpo text-ink">{solicitacao.devolutiva}</p>
        </div>
      ) : null}
    </Card>
  );
}
