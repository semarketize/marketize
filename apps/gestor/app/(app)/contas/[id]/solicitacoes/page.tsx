import Link from 'next/link';
import {
  CabecalhoDePagina,
  Card,
  Icone,
  NadaPendente,
  SecaoDePagina,
  Selo,
  TituloDeCard,
  elo,
} from '@marketize/ui';
import { Prazo } from '@marketize/ui/icones';
import type { ExcecaoNoHistorico } from '@marketize/core/dominio';
import { carregarConta } from '../dados';
import { solicitacoesDaConta } from '../../../../_dados/solicitacoes';
import { idadeLegivel } from '../../../idade';
import { rotuloDoTipo } from '../../../tipo-de-excecao';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Solicitações · ${conta.nome} · Gestor` };
}

/**
 * O histórico desta conta — fluxo-e-navegacao.md §3.
 *
 * **Linha do tempo e não tabela**, ao contrário da fila global. A fila
 * responde "o que eu atendo agora" e compara itens entre si: tabela. Esta
 * responde "o que já aconteceu com este cliente" e se lê em ordem, com a
 * devolutiva junto do pedido — que é a única forma de entender por que algo
 * foi recusado.
 *
 * **O que aparece aqui é exceção, não só pedido do cliente.** Desde o ADR-0010
 * §7 o que chega à equipe é o que sobra depois de os níveis 1 e 2 fazerem o
 * trabalho: pedido sem ação mapeada, sim, mas também campanha que não subiu e
 * token que venceu. Os verbos acompanham — não se "aprova" uma conta suspensa;
 * resolve-se, ou reconhece-se que não era nada.
 */
export default async function SolicitacoesDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const historico = await solicitacoesDaConta(conta.id);

  const abertas = historico.filter((e) => e.estado === 'aberta');
  const fechadas = historico.filter((e) => e.estado !== 'aberta');

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Solicitações"
        descricao={`Tudo que chegou à equipe sobre ${conta.nome} — o que o cliente pediu e o que o sistema levantou —, com o que foi respondido.`}
        acao={
          <Link href="/" className={elo}>
            Ver a fila completa
          </Link>
        }
      />

      {historico.length === 0 ? (
        <NadaPendente
          titulo="Nada chegou à equipe"
          descricao="Nenhum pedido deste cliente e nenhuma falha nesta conta precisaram de gente. Não é sinal de problema — é o desenho funcionando: os níveis 1 e 2 resolvem sem passar por aqui."
        />
      ) : (
        <>
          {/*
            Abertas em seção própria e antes, mesmo quebrando a ordem
            cronológica: é o único grupo com prazo correndo, e misturá-lo ao
            histórico obrigaria a varrer a lista inteira para achar o que
            ainda espera resposta.
          */}
          {abertas.length > 0 ? (
            <SecaoDePagina
              titulo="Esperando resposta"
              descricao="Com prazo correndo desde a abertura. Resolver é pela fila, onde a devolutiva é exigida."
            >
              <div className="flex flex-col gap-4">
                {abertas.map((e) => (
                  <CartaoDoHistorico key={e.id} excecao={e} />
                ))}
              </div>
            </SecaoDePagina>
          ) : null}

          <SecaoDePagina
            titulo="Histórico"
            descricao={
              fechadas.length > 0 ? 'Da mais recente para a mais antiga.' : 'Nada resolvido ainda.'
            }
          >
            {fechadas.length > 0 ? (
              <div className="flex flex-col gap-4">
                {fechadas.map((e) => (
                  <CartaoDoHistorico key={e.id} excecao={e} />
                ))}
              </div>
            ) : (
              <NadaPendente
                titulo="Nada resolvido ainda"
                descricao="O que chegou desta conta continua todo em aberto."
              />
            )}
          </SecaoDePagina>
        </>
      )}
    </div>
  );
}

function CartaoDoHistorico({ excecao }: { excecao: ExcecaoNoHistorico }) {
  const { estado, idadeEmHoras } = excecao;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <TituloDeCard como="h3">{rotuloDoTipo(excecao.tipo)}</TituloDeCard>

        {/*
          **"Resolvida" e "Não era nada", não "Aprovada" e "Recusada".** Os
          verbos são os do cartão da fila, e a diferença não é de estilo: uma
          campanha que falhou não é aprovada nem recusada, e dizer que foi
          faria o histórico do cliente contar outra história.
        */}
        {estado === 'aberta' ? (
          <Selo tom="pendente">Aberta há {idadeLegivel(idadeEmHoras)}</Selo>
        ) : estado === 'resolvida' ? (
          <Selo tom="aprovado">Resolvida</Selo>
        ) : (
          <Selo tom="rejeitado">Não era nada</Selo>
        )}

        {/*
          Severidade por texto, nunca por cor sozinha (design-system.md §2), e
          só quando ela muda a leitura: "normal" em toda linha é rótulo que o
          olho aprende a pular.
        */}
        {excecao.severidade === 'alta' ? <Selo tom="rejeitado">Urgente</Selo> : null}

        {/* `vezes` é prioridade, não enfeite: a mesma falha batendo onze vezes
            é outra conversa que a mesma falha batendo uma. */}
        {excecao.vezes > 1 ? <Selo tom="automatico">Aconteceu {excecao.vezes} vezes</Selo> : null}

        <span className="ml-auto inline-flex items-center gap-1.5 text-micro text-muted tabular-nums">
          <Icone de={Prazo} tamanho="inline" />
          {quando(excecao.abertaEm)}
        </span>
      </div>

      <p className="max-w-[68ch] text-corpo text-ink">{excecao.resumo}</p>

      {detalheLegivel(excecao.detalhe) !== undefined ? (
        <p className="max-w-[68ch] text-apoio text-muted">{detalheLegivel(excecao.detalhe)}</p>
      ) : null}

      {/*
        A devolutiva colada no pedido, não numa coluna separada. "Por que isso
        foi recusado" é a pergunta que traz o operador a esta tela, e a
        resposta a dois cliques de distância vira uma ligação para o suporte.
      */}
      {excecao.devolutiva !== undefined ? (
        <div className="rounded-campo bg-mist px-4 py-3">
          <p className="text-micro font-medium text-muted">
            O que foi respondido
            {excecao.fechadaPor !== undefined ? ` · ${excecao.fechadaPor}` : ''}
            {excecao.fechadaEm !== undefined ? ` · ${quando(excecao.fechadaEm)}` : ''}
          </p>
          <p className="mt-1 max-w-[68ch] text-corpo text-ink">{excecao.devolutiva}</p>
        </div>
      ) : null}
    </Card>
  );
}

/**
 * Fuso fixado, e não o do servidor: o histórico se lê comparando horários com
 * o que o cliente conta por telefone, e um painel em UTC porque a Hostinger
 * roda em UTC transforma isso numa conta de cabeça.
 */
function quando(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * A linha de contexto, quando há uma que caiba. Mesma função do cartão da
 * fila, e pelo mesmo motivo: o `detalhe` é `jsonb` e pode trazer qualquer
 * coisa; despejá-lo inteiro faria o cartão crescer sem a leitura melhorar.
 */
function detalheLegivel(detalhe: Record<string, unknown>): string | undefined {
  const descricao = detalhe['descricao'];
  if (typeof descricao === 'string' && descricao.trim() !== '') return descricao;
  const mensagem = detalhe['mensagem'];
  if (typeof mensagem === 'string' && mensagem.trim() !== '') return `"${mensagem}"`;
  const erro = detalhe['erro'];
  if (typeof erro === 'string' && erro.trim() !== '') return erro.slice(0, 240);
  return undefined;
}
