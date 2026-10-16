import Link from 'next/link';
import {
  Alerta,
  CabecalhoDePagina,
  Card,
  Icone,
  Requisito,
  SecaoDePagina,
  Selo,
  TituloDeCard,
  elo,
} from '@marketize/ui';
import { Seguranca } from '@marketize/ui/icones';
import { carregarConta } from '../dados';
import { atividadeDaConta } from '../../../../_dados/atividade';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Autonomia · ${conta.nome} · Gestor` };
}

/**
 * A política desta conta — ADR-0006 §2 e §9, fluxo-e-navegacao.md §3.
 *
 * **É a tela mais perigosa das sete, e o desenho precisa dizer isso.** A
 * autonomia global é leitura; esta é a única que liga alguma coisa. E o que
 * ela liga é um agente criando campanha com a verba de um cliente
 * específico — o ADR-0006 abre reconhecendo que essa decisão "remove o
 * controle mais forte que o produto tinha".
 *
 * Por isso não há interruptor aqui **ainda**: o §9 do ADR condiciona ligar o
 * opt-in a duas evidências registradas — eval do Gestor de Mídia passando na
 * dimensão de viabilidade, e histórico de dry-runs sem divergência nesta
 * conta. Nenhuma das duas existe antes da Fase 7. Um interruptor que ignore
 * os pré-requisitos é pior que nenhum: ele transforma um gate em caixa de
 * marcar.
 *
 * A lista de requisitos fica **acima** do que seria o controle, e é ela que
 * explica por que ele não está lá — mesmo arranjo do editor de cursos.
 */
export default async function AutonomiaDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const atividade = await atividadeDaConta(conta.id);

  const comDryRun = atividade.length > 0;
  const bloqueadas = atividade.filter((a) => a.desfecho === 'bloqueada').length;

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <CabecalhoDePagina
        titulo="Autonomia"
        descricao={`O que os agentes podem fazer sozinhos na conta de ${conta.nome}.`}
        acao={
          <Link href="/autonomia" className={elo}>
            Ver os limites globais
          </Link>
        }
      />

      <Card className="flex items-start gap-4 border-signal-200 bg-signal-50">
        <Icone de={Seguranca} tamanho="destaque" className="text-signal-600" />
        <div>
          <p className="text-titulo-de-card font-medium text-ink">
            Criação automática está desligada nesta conta
          </p>
          <p className="mt-1 max-w-[62ch] text-corpo text-ink">
            É o padrão de toda conta: o agente <strong className="font-medium">propõe</strong> e o
            humano aprova. Ligar a execução automática é opt-in por conta e depende das evidências
            abaixo.
          </p>
        </div>
      </Card>

      <SecaoDePagina
        titulo="O que falta para poder ligar"
        descricao="As duas condições do ADR-0006 §9. Sem as duas registradas, o opt-in não é oferecido."
      >
        <Card>
          <ol className="flex flex-col gap-4">
            <Requisito
              numero={1}
              titulo="Eval do Gestor de Mídia aprovado"
              descricao="Na dimensão “viabilidade do plano dentro da verba informada”. Chega na Fase 7."
              estado="pendente"
            />
            <Requisito
              numero={2}
              titulo="Dry-runs desta conta sem divergência bloqueante"
              descricao={
                comDryRun
                  ? `${String(atividade.length)} intenções registradas${bloqueadas > 0 ? `, ${String(bloqueadas)} recusadas pela política` : ''}. O histórico comparado entra com a escrita real.`
                  : 'Nenhuma intenção registrada nesta conta ainda.'
              }
              estado="pendente"
            />
          </ol>
        </Card>
      </SecaoDePagina>

      <SecaoDePagina
        titulo="O envelope, se for ligado"
        descricao="Verificado antes da chamada de criação, não depois. Vale para esta conta como para qualquer outra."
      >
        <div className="flex flex-col gap-3">
          <Limite
            rotulo="Por campanha criada automaticamente"
            valor="até 20% da verba taxada do ciclo"
          />
          <Limite rotulo="Somadas no mês" valor="até 40% da verba taxada do ciclo" />
          <Limite rotulo="Frequência" valor="até 2 por semana, 5 por mês" />
          <Limite rotulo="Prazo de cada uma" valor="14 dias, obrigatório" />
          <Limite rotulo="Criativo" valor="só aprovado; sem biblioteca, não cria" />
        </div>
      </SecaoDePagina>

      {/*
        O denominador do envelope mudou com o ADR-0009 e a mudança é
        substantiva: percentual sobre "verba mensal aprovada" era uma frase
        sem definição operacional. Sobre a verba taxada do ciclo, o agente não
        pode gastar o que o cliente não pagou.
      */}
      <Alerta tom="informacao">
        Campanha criada pelo agente consome verba que o cliente já declarou e pagou, e nunca gera
        cobrança nova. Sem verba taxada disponível no ciclo, ela não sobe — o que dá ao envelope um
        teto que não depende de o motor contar certo.
      </Alerta>
    </div>
  );
}

function Limite({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <Card className="flex flex-wrap items-baseline justify-between gap-3">
      <TituloDeCard como="h3">{rotulo}</TituloDeCard>
      <Selo tom="neutro">{valor}</Selo>
    </Card>
  );
}
