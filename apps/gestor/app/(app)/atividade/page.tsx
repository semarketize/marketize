import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  Esqueleto,
  NadaPendente,
  SecaoDePagina,
  elo,
} from '@marketize/ui';
import { atividade } from '../../_dados/atividade';
import { contasPorId } from '../../_dados/contas';
import { LinhaDeAtividade } from './LinhaDeAtividade';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';

export const metadata = { title: 'Atividade dos agentes · Gestor' };

export default async function Atividade({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <AtividadeCarregando />;
  if (estado === 'erro') return <AtividadeComErro />;
  if (estado === 'vazio') return <AtividadeVazia />;

  const [ATIVIDADE, CONTAS] = await Promise.all([atividade(), contasPorId()]);

  if (ATIVIDADE.length === 0) return <AtividadeVazia />;

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <CabecalhoDePagina
        titulo="Atividade dos agentes"
        descricao="Toda intenção emitida, inclusive a que a política recusou. O agente propõe; quem executa é o sistema."
        acao={
          <Link href="/autonomia" className={elo}>
            Ver a política
          </Link>
        }
      />

      {/*
        **Era "Últimas 24 horas" e a lista não era de 24 horas.** O recorte
        de um dia é o da `/`, onde a pergunta é "está tudo normal agora"; aqui
        a pergunta é "o que já aconteceu", e cortar o histórico em um dia
        esconderia justamente o que se vem investigar.
      */}
      <SecaoDePagina titulo="Histórico" descricao="Da mais recente para a mais antiga.">
        <div className="flex flex-col gap-4">
          {ATIVIDADE.map((entrada) => (
            <LinhaDeAtividade key={entrada.id} entrada={entrada} contas={CONTAS} />
          ))}
        </div>
      </SecaoDePagina>

      {/*
        **O desfecho que falta, dito em vez de escondido.** `bloqueada` é a
        política recusando ação por iniciativa do agente (ADR-0010), e o worker
        ainda não chama o motor de autonomia — nada aqui foi barrado porque
        nada passa pelo motor ainda. Uma tela que mostrasse zero bloqueios sem
        explicar faria o operador concluir que a política está funcionando.
      */}
      <p className="max-w-[68ch] text-apoio text-muted">
        Nenhuma linha aparece como <em>não executa sozinha</em> ainda: o motor de autonomia decide
        ações de operador, e o agente ainda não passa por ele. Enquanto isso, o que o agente não
        pode fazer sozinho ele não tenta — a política vive em{' '}
        <Link href="/autonomia" className={elo}>
          Autonomia
        </Link>
        .
      </p>
    </div>
  );
}

function AtividadeVazia() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <CabecalhoDePagina
        titulo="Atividade dos agentes"
        descricao="Toda intenção emitida, inclusive a que a política recusou."
      />
      <NadaPendente
        titulo="Nenhuma atividade registrada"
        descricao="Os agentes ainda não emitiram nenhuma intenção. Assim que uma conta tiver campanha no ar, o histórico começa aqui."
        saida={
          <Link href="/autonomia" className={elo}>
            Revisar a política de autonomia
          </Link>
        }
      />
    </div>
  );
}

function AtividadeCarregando() {
  return (
    <AreaCarregando rotulo="Carregando atividade dos agentes">
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
        <Esqueleto className="h-8 w-72 max-w-full" />
        {[0, 1, 2].map((i) => (
          <Esqueleto key={i} className="h-40 w-full rounded-container" />
        ))}
      </div>
    </AreaCarregando>
  );
}

function AtividadeComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Atividade dos agentes" />
      <Alerta tom="erro">
        Não consegui carregar o histórico. Os agentes continuam operando sob a política vigente —
        use o KillSwitch da moldura se precisar interromper.
      </Alerta>
    </div>
  );
}
