import Link from 'next/link';
import {
  Alerta,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  Icone,
  MemoriaDeCalculo,
  SecaoDePagina,
  TituloDeCard,
  VoltarPara,
  elo,
} from '@marketize/ui';
import { Fee, Seguranca } from '@marketize/ui/icones';
import { memoriaDaTaxa } from '../../../_dados/cobrancas';
import { conta } from '../../../_dados/negocio';
import { lerEstado, type PropsDePagina } from '../../../_dev/estado';
import { EloDeAjuda } from '../../_componentes/PedirAjuda';
import { BotaoDeRecarregar } from '../../../_pagina/BotaoDeRecarregar';
import { MetodoDePagamento } from './MetodoDePagamento';

export const metadata = { title: 'Pagar a taxa de gestão · Marketize' };

/**
 * Fase 6. O gate de pagamento antes de as campanhas subirem.
 *
 * Duas coisas aqui são invariante, não escolha de tela:
 *
 * **O valor não vem do cliente.** O fee é calculado sobre verba verificada por
 * API — esta página só exibe um número que já foi conferido do outro lado. Não
 * há campo editável de verba aqui, e não pode haver.
 *
 * **A campanha não sobe por esta tela.** A transição para `ativa` acontece por
 * webhook server-side, nunca por um caminho que sai do navegador do cliente.
 * Por isso o estado "carregando" desta página é uma espera de verdade — ela
 * aguarda o provedor confirmar, e diz isso em vez de fingir progresso.
 *
 * **A ordem está confirmada pelo ADR-0009.** A taxa incide sobre a verba
 * declarada no plano de mídia e é paga antes de a campanha subir — que é
 * exatamente a leitura em que esta tela foi construída. O cenário que a
 * mudaria (taxa sobre valor aportado na conta de anúncio, com o aporte vindo
 * primeiro) foi descartado.
 */
export default async function Pagamento({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);
  const [FEE, CONTA] = await Promise.all([memoriaDaTaxa(), conta()]);

  if (estado === 'carregando') return <AguardandoConfirmacao />;
  if (estado === 'erro') return <PagamentoComErro />;

  return (
    // `data-sem-assistente`: aqui a pessoa confere quanto vai pagar, e um
    // convite a conversar é distração no pior momento (ADR-0017 §4).
    <div data-sem-assistente className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <VoltarPara href="/ativar" Link={Link}>
        O que falta para colocar no ar
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Pagar a taxa de gestão"
        descricao="Uma cobrança só, antes de as campanhas subirem. Depois disso, nada é cobrado automaticamente."
      />

      {/*
        **O negócio nomeado no ponto da decisão** (ADR-0016 §5).

        Um usuário pode ter vários negócios, e esta é uma das três telas em que
        se move dinheiro. Com a moldura fora, o nome não está mais visível o
        tempo todo — e isso é ganho, não perda: nome em barra fixa é o que o
        olho aprende a ignorar, e aqui ele fica entre o título e a conta, onde
        quem vai pagar não tem como não ler.
      */}
      <Alerta tom="informacao">
        <span>
          Esta cobrança é da conta <strong className="font-medium">{CONTA.nome}</strong>. As
          campanhas que vão subir são as dela.
        </span>
      </Alerta>

      <SecaoDePagina titulo="O que está sendo cobrado">
        <Card className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <Icone de={Fee} tamanho="destaque" className="text-signal-600" />
            <TituloDeCard>Memória de cálculo</TituloDeCard>
          </div>

          <MemoriaDeCalculo linhas={FEE.linhas} total={FEE.total} rodape={FEE.rodape} />
        </Card>
      </SecaoDePagina>

      {/*
        **O cartão saiu de caminho ativo e virou "em breve" (ADR-0018).** A
        medição mostrou que nem o Asaas nem o Pagar.me oferecem iframe de
        captura, e um formulário nosso traz teste de intrusão anual. Enquanto
        esse enquadramento não for decidido, oferecer o botão aqui prometeria
        um caminho que não existe — e esta é a tela onde a promessa falsa custa
        mais caro, porque é a que fica entre a pessoa e a campanha no ar.
      */}
      <SecaoDePagina
        titulo="Como você prefere pagar"
        descricao="Por enquanto só PIX, e ele confirma na hora."
      >
        <div className="grid gap-(--grade-gutter) amplo:grid-cols-2">
          <Card className="flex flex-col gap-3">
            <TituloDeCard>PIX</TituloDeCard>
            <p className="text-apoio text-muted">
              Confirmação imediata. As campanhas entram na fila de subida assim que o pagamento cai.
            </p>
            <div className="mt-1">
              <MetodoDePagamento metodo="pix" />
            </div>
          </Card>

          <Card className="flex flex-col gap-3">
            <TituloDeCard>Cartão de crédito</TituloDeCard>
            <p className="text-apoio text-muted">
              Em breve. Por enquanto o PIX é o caminho — e, para a taxa, ele é mais rápido que o
              cartão de qualquer forma.
            </p>
          </Card>
        </div>
      </SecaoDePagina>

      <Card className="flex items-start gap-3 border-signal-200 bg-signal-50">
        <Icone de={Seguranca} tamanho="destaque" className="mt-0.5 shrink-0 text-signal-600" />
        <p className="max-w-[58ch] text-corpo text-ink">
          {/*
            O valor vem da mesma memória de cálculo que a tela mostra acima.
            Estava escrito à mão como "R$ 1.200,00" enquanto a memória dizia
            R$ 1.700,00 — dois números de dinheiro discordando na mesma página,
            e justamente na que explica a diferença entre taxa e verba.
          */}
          Esta é a taxa de gestão da Marketize. A verba de {FEE.linhas[0]?.valor ?? 'anúncio'}{' '}
          continua sendo paga por você direto à Meta, com o seu cartão —{' '}
          <Link href="/aprender/o-basico-do-dinheiro/verba-e-taxa" className={elo}>
            a diferença entre os dois está explicada aqui
          </Link>
          .
        </p>
      </Card>
    </div>
  );
}

/**
 * A espera pelo webhook.
 *
 * Acima de 10 segundos o §3 (Doherty) manda sair do spinner e ir para segundo
 * plano com notificação — é o que esta tela faz: diz que pode fechar, e
 * promete o aviso. Um spinner girando enquanto o provedor confirma treina a
 * pessoa a ficar olhando para uma tela que não depende dela.
 */
function AguardandoConfirmacao() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <VoltarPara href="/ativar" Link={Link}>
        O que falta para colocar no ar
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Esperando a confirmação do pagamento"
        descricao="Assim que o provedor confirmar, as campanhas entram na fila de subida. Isso não depende mais de você."
      />

      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-4 w-48" />
          <Esqueleto className="h-8 w-40" />
        </div>

        <p className="max-w-[58ch] text-corpo text-muted">
          Pode fechar esta página. A gente avisa por e-mail quando estiver no ar — e o estado da
          conta também muda sozinho no seu início.
        </p>
      </Card>

      <p className="text-apoio text-muted">
        Pagou por PIX e já faz mais de cinco minutos?{' '}
        <EloDeAjuda sobre="Pagamento da taxa de gestão — PIX não confirmado" tipo="outro">
          Avise a equipe com o comprovante
        </EloDeAjuda>
        .
      </p>
    </div>
  );
}

function PagamentoComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <VoltarPara href="/ativar" Link={Link}>
        O que falta para colocar no ar
      </VoltarPara>

      <CabecalhoDePagina titulo="Pagar a taxa de gestão" />

      {/*
        Numa tela de dinheiro, a primeira coisa que o erro precisa dizer é se
        cobrou ou não. Tudo o mais vem depois disso.
      */}
      <Alerta tom="erro">
        Não consegui falar com o provedor de pagamento. Nada foi cobrado — se você viu uma cobrança,
        ela não veio daqui.
      </Alerta>

      <div className="flex flex-wrap items-center gap-4">
        <BotaoDeRecarregar />
        <EloDeAjuda sobre="Erro no provedor de pagamento" tipo="outro">
          Falar com suporte
        </EloDeAjuda>
      </div>
    </div>
  );
}
