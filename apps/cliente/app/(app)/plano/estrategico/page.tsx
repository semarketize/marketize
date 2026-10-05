import Link from 'next/link';
import {
  BarraDeAprovacao,
  BlocoDoAgente,
  CabecalhoDePagina,
  Card,
  Icone,
  SecaoDePagina,
  VoltarPara,
} from '@marketize/ui';
import { Avancar } from '@marketize/ui/icones';
import { conta } from '../../../_dados/negocio';
import { planoEstrategico } from '../../../_dados/planos';
import { lerGeracao, type PropsDePagina } from '../../../_dev/estado';
import { GeracaoDoPlano } from '../GeracaoDoPlano';
import { ESTRATEGICO } from '../textos-de-geracao';
import { BotaoDeAjuda } from '../../_componentes/PedirAjuda';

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
 */
export default async function PlanoEstrategico({ searchParams }: PropsDePagina) {
  const geracao = lerGeracao(await searchParams);
  const [CONTA_DEMO, PLANO_ESTRATEGICO] = await Promise.all([conta(), planoEstrategico()]);

  // Enquanto o agente escreve — ou enquanto a escrita falhou — não há plano a
  // aprovar. Mostrar a barra de aprovação sobre um texto pela metade
  // convidaria a aprovar o que ainda não existe.
  if (geracao !== 'pronto') {
    return (
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
        <CabecalhoDePagina
          titulo="Seu plano estratégico"
          descricao={`Para ${CONTA_DEMO.nome}, a partir do que você contou.`}
        />
        <GeracaoDoPlano
          estado={geracao}
          agente="Estrategista"
          parcial={ESTRATEGICO.parcial}
          completo={ESTRATEGICO.completo}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
        <CabecalhoDePagina
          titulo="Seu plano estratégico"
          descricao={`Para ${CONTA_DEMO.nome}, a partir do que você contou. Leia com calma — nada vai para o ar antes de você aprovar.`}
        />

        <BlocoDoAgente agente={PLANO_ESTRATEGICO.agente} quando={PLANO_ESTRATEGICO.quando}>
          <p className="text-titulo-de-card font-medium">{PLANO_ESTRATEGICO.resumo}</p>

          <div className="mt-6 flex flex-col gap-6">
            {PLANO_ESTRATEGICO.secoes.map((secao) => (
              <section key={secao.titulo}>
                <h2 className="text-titulo-de-card font-medium text-ink">{secao.titulo}</h2>
                <p className="mt-2 text-corpo">{secao.corpo}</p>
              </section>
            ))}
          </div>
        </BlocoDoAgente>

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

        {/*
        Sem botão de rejeitar (ADR-0007 §3): rejeitar não é desfecho útil — o
        cliente não quer *não ter plano*, quer um plano diferente. "Pedir
        ajuste" abre conversa com o agente; "Rejeitar" produziria um beco.
      */}
      </div>

      {/* Fora da coluna de leitura — ver o comentário em /plano/midia. */}
      <BarraDeAprovacao
        resumo={
          <>
            {/* Resumo da barra, não cabeçalho de seção — ver a nota em
                /plano/midia. */}
            <span className="block text-titulo-de-card font-medium text-ink">
              Plano estratégico
            </span>
            <span className="block">
              Aprovar libera o plano de mídia, com a verba e a taxa de gestão.
            </span>
          </>
        }
        primaria={
          <Link
            href="/plano/midia"
            className="inline-flex items-center gap-2 rounded-controle bg-signal-600 px-6 py-3 text-corpo font-medium text-paper transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-700 active:bg-signal-800 foco-visivel"
          >
            Aprovar e ver o plano de mídia
            <Icone de={Avancar} tamanho="acao" />
          </Link>
        }
        secundaria={
          <BotaoDeAjuda variante="secundaria" sobre="Plano estratégico" tipo="outro">
            Pedir um ajuste
          </BotaoDeAjuda>
        }
      />
    </div>
  );
}
