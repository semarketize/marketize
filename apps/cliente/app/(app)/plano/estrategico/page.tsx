import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Alerta,
  BarraDeAprovacao,
  BlocoDoAgente,
  CabecalhoDePagina,
  Card,
  EstadoVazio,
  Icone,
  SecaoDePagina,
  VoltarPara,
} from '@marketize/ui';
import { Aprovado, Avancar, Pendente } from '@marketize/ui/icones';
import { conversaCom } from '@marketize/core/conversa';
import { conta } from '../../../_dados/negocio';
import { numeroDoAgente } from '../../../_dados/agente';
import {
  planoEstrategicoDaConta,
  planoEstrategicoDeDemonstracao,
  type PlanoParaMostrar,
} from '../../../_dados/planos';
import { abrirSessao } from '../../../_dados/sessao';
import { geracaoForcada, type PropsDePagina } from '../../../_dev/estado';
import { GeracaoDoPlano } from '../GeracaoDoPlano';
import { ESTRATEGICO } from '../textos-de-geracao';
import { BotaoDeAjuda } from '../../_componentes/PedirAjuda';
import { aprovarPlano } from './acoes';

export const metadata = { title: 'Plano estratégico · Marketize' };

/**
 * Arquétipo "documento com decisão" (fluxo-e-navegacao.md §8), Fase 3.
 *
 * Página própria e barra fixa (ADR-0007 §3). O plano é longo e se lê inteiro
 * antes de decidir; aprovar dentro de um card no meio de outra tela convidaria
 * ao clique sem leitura, e uma barra só no fim obrigaria a rolar de volta —
 * que é como se produz aprovação por cansaço.
 *
 * Todo o conteúdo gerado vive dentro de `BlocoDoAgente`, com os três sinais de
 * atribuição do §4. A seção "o que não vamos fazer" fica lá dentro junto com o
 * resto de propósito: ela é decisão do agente tanto quanto as outras, e é a
 * que mais gera pergunta.
 *
 * **O plano vem do banco** — o que o Estrategista escreveu para o negócio da
 * sessão. Em desenvolvimento, `?geracao=` ainda força os estados de
 * demonstração, com a simulação de escrita que serviu à revisão da tela.
 */
export default async function PlanoEstrategico({ searchParams }: PropsDePagina) {
  // A volta fica aqui, uma vez só, e não em cada estado: é o desfecho da rota
  // (`packages/fixtures/test/caminho-de-volta.test.ts`).
  return (
    <div className="flex flex-col gap-10">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>
      {await conteudo(await searchParams)}
    </div>
  );
}

async function conteudo(params: Awaited<PropsDePagina['searchParams']>) {
  const forcada = geracaoForcada(params);

  if (forcada !== undefined) {
    const [CONTA_DEMO, plano] = await Promise.all([conta(), planoEstrategicoDeDemonstracao()]);
    if (forcada === 'pronto') return <PlanoPronto negocio={CONTA_DEMO.nome} plano={plano} />;
    return (
      <ColunaDoPlano negocio={CONTA_DEMO.nome}>
        <GeracaoDoPlano
          estado={forcada}
          agente="Estrategista"
          parcial={ESTRATEGICO.parcial}
          completo={ESTRATEGICO.completo}
        />
      </ColunaDoPlano>
    );
  }

  const sessao = await abrirSessao();
  if (sessao === undefined) redirect('/entrar');

  const [dados, numero] = await Promise.all([planoEstrategicoDaConta(sessao), numeroDoAgente()]);

  if (dados.estado === 'pronto') return <PlanoPronto negocio={dados.negocio} plano={dados.plano} />;
  if (dados.estado === 'aprovado') {
    return <PlanoPronto negocio={dados.negocio} plano={dados.plano} aprovado />;
  }

  if (dados.estado === 'escrevendo') {
    return (
      <ColunaDoPlano negocio={dados.negocio}>
        <Card className="flex items-start gap-3">
          <Icone de={Pendente} tamanho="acao" className="mt-0.5 text-muted" />
          <div className="flex flex-col gap-2">
            <p className="text-corpo font-medium text-ink">O Estrategista está escrevendo.</p>
            <p className="max-w-[58ch] text-corpo text-muted">
              Costuma levar alguns minutos. Quando ficar pronto, o aviso chega no WhatsApp com o
              link para cá.
            </p>
            <Link
              href="/plano/estrategico"
              className="text-corpo font-medium text-signal-600 foco-visivel"
            >
              Ver se já ficou pronto
            </Link>
          </div>
        </Card>
      </ColunaDoPlano>
    );
  }

  // Nenhum plano, ou o último falhou: os dois se resolvem pedindo na conversa,
  // que é onde o briefing é contado (ADR-0013).
  const pedir =
    numero === undefined ? (
      <Link href="/" className="text-corpo font-medium text-signal-600 foco-visivel">
        Voltar ao início
      </Link>
    ) : (
      <a
        href={conversaCom(numero, 'Quero o meu plano estratégico')}
        className="inline-flex items-center gap-2 rounded-controle bg-signal-600 px-6 py-3 text-corpo font-medium text-paper transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-700 active:bg-signal-800 foco-visivel"
      >
        Pedir o plano na conversa
        <Icone de={Avancar} tamanho="acao" />
      </a>
    );

  return (
    <ColunaDoPlano negocio={dados.negocio}>
      {dados.estado === 'falhou' ? (
        <Alerta tom="atencao">
          O último plano não saiu. Nada foi perdido — é só pedir de novo na conversa.
        </Alerta>
      ) : null}
      <EstadoVazio
        titulo="Seu plano ainda não foi escrito"
        descricao="O plano nasce do que você conta sobre o negócio: o que vende, onde fica, quem compra e quanto dá para investir. Conte isso na conversa e peça o plano — ele chega aqui em alguns minutos."
        acao={pedir}
      />
    </ColunaDoPlano>
  );
}

function ColunaDoPlano({ negocio, children }: { negocio: string; children: React.ReactNode }) {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <CabecalhoDePagina
        titulo="Seu plano estratégico"
        descricao={`Para ${negocio}, a partir do que você contou.`}
      />
      {children}
    </div>
  );
}

function PlanoPronto({
  negocio,
  plano,
  aprovado = false,
}: {
  negocio: string;
  plano: PlanoParaMostrar;
  aprovado?: boolean;
}) {
  return (
    <>
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
        <CabecalhoDePagina
          titulo="Seu plano estratégico"
          descricao={
            aprovado
              ? `Para ${negocio}. Você aprovou este plano.`
              : `Para ${negocio}, a partir do que você contou. Leia com calma — nada vai para o ar antes de você aprovar.`
          }
        />

        {aprovado ? (
          <Card className="flex items-start gap-3">
            <Icone de={Aprovado} tamanho="acao" className="mt-0.5 text-ink" />
            <p className="max-w-[58ch] text-corpo text-ink">
              Plano aprovado. O próximo passo é o plano de mídia — onde a verba vai, campanha por
              campanha, com a taxa calculada antes de qualquer pagamento. A gente segue pelo
              WhatsApp.
            </p>
          </Card>
        ) : null}

        <BlocoDoAgente agente={plano.agente} quando={plano.quando}>
          <p className="text-titulo-de-card font-medium">{plano.resumo}</p>

          <div className="mt-6 flex flex-col gap-6">
            {plano.secoes.map((secao) => (
              <section key={secao.titulo}>
                <h2 className="text-titulo-de-card font-medium text-ink">{secao.titulo}</h2>
                <p className="mt-2 whitespace-pre-line text-corpo">{secao.corpo}</p>
              </section>
            ))}
          </div>
        </BlocoDoAgente>

        {aprovado ? null : (
          <SecaoDePagina
            titulo="O que acontece depois que você aprovar"
            descricao="Nenhum passo gasta dinheiro sem você ver a conta antes."
          >
            <Card className="flex flex-col gap-4">
              {[
                'O Gestor de Mídia monta o plano de mídia: quanto vai para cada campanha.',
                'Você vê a taxa de gestão calculada sobre a sua verba, com a memória de cálculo.',
                'Só então conectamos a conta de anúncios e as campanhas sobem.',
              ].map((passo, indice) => (
                <p key={passo} className="flex items-start gap-3 text-corpo text-ink">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-controle border border-line-strong text-micro tabular-nums text-muted">
                    {indice + 1}
                  </span>
                  <span className="max-w-[58ch]">{passo}</span>
                </p>
              ))}
            </Card>
          </SecaoDePagina>
        )}

        {/*
        Sem botão de rejeitar (ADR-0007 §3): rejeitar não é desfecho útil — o
        cliente não quer *não ter plano*, quer um plano diferente. "Pedir
        ajuste" abre conversa com o agente; "Rejeitar" produziria um beco.
      */}
      </div>

      {aprovado ? null : (
        // Fora da coluna de leitura — ver o comentário em /plano/midia.
        <BarraDeAprovacao
          resumo={
            <>
              {/* Resumo da barra, não cabeçalho de seção — ver a nota em
                  /plano/midia. */}
              <span className="block text-titulo-de-card font-medium text-ink">
                Plano estratégico
              </span>
              <span className="block">Aprovar libera o plano de mídia, com a verba e a taxa.</span>
            </>
          }
          primaria={
            <form action={aprovarPlano}>
              <input type="hidden" name="plano" value={plano.id} />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-controle bg-signal-600 px-6 py-3 text-corpo font-medium text-paper transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-700 active:bg-signal-800 foco-visivel"
              >
                Aprovar o plano para {negocio}
                <Icone de={Avancar} tamanho="acao" />
              </button>
            </form>
          }
          secundaria={
            <BotaoDeAjuda variante="secundaria" sobre="Plano estratégico" tipo="outro">
              Pedir um ajuste
            </BotaoDeAjuda>
          }
        />
      )}
    </>
  );
}
