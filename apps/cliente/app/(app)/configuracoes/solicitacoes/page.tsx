import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  BlocoDaEquipe,
  BlocoDoAgente,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  EstadoVazio,
  Icone,
  SecaoDePagina,
  Selo,
  VoltarPara,
  elo,
} from '@marketize/ui';
import { Adicionar } from '@marketize/ui/icones';
import { conta } from '../../../_dados/negocio';
import { solicitacoes } from '../../../_dados/solicitacoes';
import { type Solicitacao } from '@marketize/core/dominio';
import { lerEstado, type PropsDePagina } from '../../../_dev/estado';
import { BotaoDeAjuda } from '../../_componentes/PedirAjuda';

export const metadata = { title: 'Solicitações · Marketize' };

export default async function Solicitacoes({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <SolicitacoesCarregando />;
  if (estado === 'erro') return <SolicitacoesComErro />;

  const [daConta, todas] = await Promise.all([conta(), solicitacoes()]);
  const MINHAS = todas.filter((s) => s.contaId === daConta.id);
  if (estado === 'vazio') return <SolicitacoesVazio />;

  const abertas = MINHAS.filter((s) => s.estado === 'pendente');
  const respondidas = MINHAS.filter((s) => s.estado !== 'pendente');

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-12">
      <VoltarPara href="/configuracoes" Link={Link}>
        Configurações
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Solicitações"
        descricao="Peça uma mudança com suas palavras. Não precisa saber o nome técnico."
        acao={
          <BotaoDeAjuda sobre="Histórico de solicitações">
            <Icone de={Adicionar} tamanho="acao" />
            Nova solicitação
          </BotaoDeAjuda>
        }
      />

      {abertas.length > 0 ? (
        <SecaoDePagina
          titulo="Esperando resposta"
          descricao="A promessa é responder em menos de 4 horas úteis."
        >
          <div className="flex flex-col gap-4">
            {abertas.map((s) => (
              <LinhaDeSolicitacao key={s.id} solicitacao={s} />
            ))}
          </div>
        </SecaoDePagina>
      ) : null}

      <SecaoDePagina
        titulo="Já respondidas"
        descricao="A devolutiva fica guardada junto do pedido."
      >
        <div className="flex flex-col gap-4">
          {respondidas.map((s) => (
            <LinhaDeSolicitacao key={s.id} solicitacao={s} />
          ))}
        </div>
      </SecaoDePagina>
    </div>
  );
}

/**
 * Uma solicitação como card, não como linha de tabela: o conteúdo é texto
 * corrido de tamanho variável — o pedido do cliente e a devolutiva — e tabela
 * com célula de parágrafo vira coluna estreita e ilegível.
 */
function LinhaDeSolicitacao({ solicitacao }: { solicitacao: Solicitacao }) {
  return (
    <Card className="relative flex flex-col gap-3 transition-colors duration-(--movimento-rapido) ease-out hover:border-line-strong focus-within:border-signal-600">
      <div className="flex flex-wrap items-center gap-3">
        <VoltarPara href="/configuracoes" Link={Link}>
          Configurações
        </VoltarPara>

        {/*
          O título vira o link para o pedido, e o `::before` estica o alvo até
          as bordas do card — mesmo padrão do `CartaoDeMidia`. Sem isto o
          deep link do §11 existiria sem nenhum caminho pela interface, e só
          quem recebesse o e-mail chegaria lá.
        */}
        <h3 className="text-titulo-de-card font-medium text-ink">
          <Link
            href={`/configuracoes/solicitacoes/${solicitacao.id}`}
            className="rounded-campo foco-visivel [--foco-offset-local:4px] before:absolute before:inset-0 before:rounded-container before:content-['']"
          >
            {solicitacao.tipo}
          </Link>
        </h3>

        {solicitacao.estado === 'pendente' ? (
          <Selo tom="pendente">Aguardando resposta</Selo>
        ) : solicitacao.estado === 'aprovado' ? (
          <Selo tom="aprovado">Atendida</Selo>
        ) : (
          <Selo tom="rejeitado">Não atendida</Selo>
        )}

        <span className="ml-auto text-micro text-muted">{solicitacao.abertaEm}</span>
      </div>

      <p className="text-corpo text-ink">{solicitacao.descricao}</p>

      {/*
        Duas devolutivas diferentes, dois blocos diferentes.
        
        A versão anterior usava a mesma caixa de atribuição de IA para as duas,
        o que dizia que uma pessoa da equipe era um agente — atribuição errada é
        pior que atribuição ausente, porque afirma algo falso sobre quem
        decidiu. O §4 existe para garantir o contrário disso.
      */}
      {solicitacao.devolutiva !== undefined ? (
        solicitacao.automatica ? (
          <BlocoDoAgente agente="Gestor de Mídia" variante="compacto">
            {solicitacao.devolutiva}
          </BlocoDoAgente>
        ) : (
          <BlocoDaEquipe>{solicitacao.devolutiva}</BlocoDaEquipe>
        )
      ) : null}
    </Card>
  );
}

function SolicitacoesVazio() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <VoltarPara href="/configuracoes" Link={Link}>
        Configurações
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Solicitações"
        descricao="Peça uma mudança com suas palavras. Não precisa saber o nome técnico."
      />

      <EstadoVazio
        titulo="Você ainda não pediu nada"
        descricao="Trocar uma foto, mexer no orçamento, pausar por uma semana de férias. Escreva do seu jeito: alguém da equipe lê, responde por escrito, e a resposta fica guardada aqui."
        acao={
          <Link href="/" className={elo}>
            Ver o que falta para colocar no ar
          </Link>
        }
      />
    </div>
  );
}

function SolicitacoesCarregando() {
  return (
    <AreaCarregando rotulo="Carregando suas solicitações">
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-56" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>

        {[0, 1, 2].map((i) => (
          <Esqueleto key={i} className="h-32 w-full rounded-container" />
        ))}
      </div>
    </AreaCarregando>
  );
}

function SolicitacoesComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <VoltarPara href="/configuracoes" Link={Link}>
        Configurações
      </VoltarPara>

      <CabecalhoDePagina titulo="Solicitações" />

      <Alerta tom="erro">
        Não consegui carregar seus pedidos. Nenhum deles foi perdido — eles continuam na fila da
        equipe.
      </Alerta>

      <p className="text-corpo text-muted">
        Se for urgente, fale com a gente pelo WhatsApp que está no rodapé do e-mail de boas-vindas.
      </p>
    </div>
  );
}
