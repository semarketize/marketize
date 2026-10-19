import Link from 'next/link';
import { CabecalhoDePagina, Card, Metrica, SecaoDePagina, TituloDeCard, elo } from '@marketize/ui';
import { carregarConta } from './dados';
import { abertasDaConta } from '../../../_dados/solicitacoes';
import { atividadeDaConta } from '../../../_dados/atividade';
import { painelDaConta } from '../../../_dados/intervencao';
import { operadorDaSessao } from '../../../_dados/excecoes';
import { PainelDeIntervencao } from './PainelDeIntervencao';
import { ROTULO_DO_ESTADO } from '../estado-da-conta';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `${conta.nome} · Gestor` };
}

/**
 * Arquétipo "painel de estado" (fluxo-e-navegacao.md §8): o estado da conta em
 * cinco segundos.
 *
 * A pergunta que esta tela responde é "o que está acontecendo aqui", não "o
 * que eu faço agora" — para agir, o operador vai para a aba certa. Por isso
 * cada número traz o caminho: um total de campanhas sem link é um número que
 * obriga a procurar.
 */
export default async function VisaoGeralDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const [pendentes, atividade] = await Promise.all([
    // **Conta, não lista.** Trazer o histórico inteiro para medir o
    // comprimento dele gravaria `operador.leu_excecoes_da_conta` — uma leitura
    // do que o cliente escreveu — para quem só olhou um cartão de número.
    abertasDaConta(conta.id),
    atividadeDaConta(conta.id),
  ]);
  const [painel, operador] = await Promise.all([painelDaConta(conta.id), operadorDaSessao()]);

  // **Do mesmo `painelDaConta` que a aba de campanhas usa**, e não de uma
  // segunda fonte: a visão geral contava campanhas de fixture enquanto a aba
  // ao lado já lia o banco, e as duas telas discordavam sobre a mesma conta.
  const campanhas = painel?.campanhas ?? [];
  const ativas = campanhas.filter((c) => c.estado === 'no_ar').length;
  const aguardando = atividade.filter((a) => a.desfecho === 'aguardando').length;

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo={conta.nome}
        descricao={`${conta.segmento} · ${conta.cidade} · cliente desde ${conta.desde}`}
      />

      <section aria-label="Números da conta" className="grade-de-cartoes">
        <Metrica rotulo="Verba declarada" valor={conta.verbaMensal} apoio="no ciclo corrente" />
        <Metrica rotulo="Taxa de gestão" valor={conta.feeAplicado} apoio={conta.faixaDeFee} />
        <Metrica
          rotulo="Campanhas ativas"
          valor={String(ativas)}
          apoio={`de ${String(campanhas.length)} no total`}
        />
        {/*
          Solicitações pendentes é o único número desta tela com prazo
          atrelado, e por isso vem por último: é a última posição que o olho
          varre e a que fica na memória (§5.2, mesmo argumento da Auditoria no
          menu).
        */}
        <Metrica
          rotulo="Solicitações abertas"
          valor={String(pendentes)}
          apoio={pendentes > 0 ? 'esperando resposta' : 'nada na fila'}
        />
      </section>

      <SecaoDePagina
        titulo="Onde a conta está"
        descricao="O estado de ativação decide o que faz sentido fazer nas outras abas."
      >
        <Card className="flex flex-col gap-4">
          <TituloDeCard como="h3">{ROTULO_DO_ESTADO[conta.estado]}</TituloDeCard>

          <p className="max-w-[68ch] text-corpo text-ink">{explicacao(conta.estado)}</p>

          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href={`/contas/${conta.id}/campanhas`} className={elo}>
              Ver as campanhas
            </Link>
            <Link href={`/contas/${conta.id}/contexto`} className={elo}>
              Ver o que os agentes leram
            </Link>
            {aguardando > 0 ? (
              <Link href={`/contas/${conta.id}/atividade`} className={elo}>
                {aguardando} {aguardando === 1 ? 'intenção aguardando' : 'intenções aguardando'}{' '}
                aprovação
              </Link>
            ) : null}
          </div>
        </Card>
      </SecaoDePagina>

      {/*
        A intervenção vem depois do estado, e não antes: quem abre a conta
        precisa primeiro entender onde ela está, e só então agir. Pôr os botões
        no topo convidaria a agir sem ler.
      */}
      <PainelDeIntervencao
        accountId={conta.id}
        nomeDaConta={conta.nome}
        ehAdmin={operador?.papel === 'admin'}
        {...(painel?.conexao === undefined ? {} : { conexao: painel.conexao })}
        {...(painel?.propostaPendente === undefined
          ? {}
          : { propostaPendente: { resumo: painel.propostaPendente.resumo } })}
        {...(painel?.cobrancaAberta === undefined ? {} : { cobrancaAberta: painel.cobrancaAberta })}
        {...(painel?.ciclo === undefined ? {} : { ciclo: painel.ciclo })}
      />
    </div>
  );
}

/**
 * O estado em uma frase de operação — o que ele significa para quem vai agir,
 * não a definição dele.
 *
 * "Aguardando pagamento da taxa" já está no selo; o que o operador precisa
 * saber é que nada sobe até o webhook confirmar, e que empurrar a campanha na
 * mão não é um caminho que exista.
 */
function explicacao(estado: string): string {
  const mapa: Record<string, string> = {
    ativa: 'A conta está operando. Campanhas no ar, agentes trabalhando dentro da política.',
    aguardando_pagamento_fee:
      'O plano foi aprovado e a taxa ainda não foi paga. Nenhuma campanha sobe até o webhook confirmar o pagamento — não há caminho manual, e isso é invariante, não configuração.',
    plano_midia_pronto:
      'O plano de mídia foi gerado e espera a aprovação do cliente. A conta não gasta nada até lá.',
    plano_estrategico_pronto: 'A estratégia está pronta e o plano de mídia ainda não foi gerado.',
    contexto_parcial:
      'O cliente começou a responder o contexto e parou no meio. Sem o contexto completo, os agentes não têm o que ler.',
    contexto_completo: 'O contexto está completo e a geração do plano pode começar.',
    verificada: 'E-mail verificado. O cliente ainda não respondeu nada sobre o negócio.',
    cadastrada: 'Cadastro feito, e-mail ainda não verificado.',
    ativando: 'Ativação em curso: conta de anúncios conectando e primeira campanha subindo.',
  };

  return mapa[estado] ?? 'Estado sem descrição registrada.';
}
