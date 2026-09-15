import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  Icone,
  NadaPendente,
  SecaoDePagina,
  Selo,
  elo,
} from '@marketize/ui';
import { Automatico, Pendente, Rejeitado } from '@marketize/ui/icones';
import { ATIVIDADE, CONTAS, type EntradaDeAtividade } from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';

export const metadata = { title: 'Atividade dos agentes · Gestor' };

/**
 * O desfecho decide ícone, selo e texto ao mesmo tempo — três sinais para a
 * mesma informação (§4). Numa tela que audita decisão de máquina sobre verba de
 * cliente, redundância não é excesso.
 */
const DESFECHO = {
  executada: { icone: Automatico, tom: 'automatico' as const, texto: 'Executada automaticamente' },
  aguardando: { icone: Pendente, tom: 'pendente' as const, texto: 'Aguardando aprovação' },
  bloqueada: { icone: Rejeitado, tom: 'rejeitado' as const, texto: 'Bloqueada pela política' },
};

export default async function Atividade({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <AtividadeCarregando />;
  if (estado === 'erro') return <AtividadeComErro />;
  if (estado === 'vazio') return <AtividadeVazia />;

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

      <SecaoDePagina titulo="Últimas 24 horas" descricao="Da mais recente para a mais antiga.">
        <div className="flex flex-col gap-4">
          {ATIVIDADE.map((entrada) => (
            <LinhaDeAtividade key={entrada.id} entrada={entrada} />
          ))}
        </div>
      </SecaoDePagina>
    </div>
  );
}

function LinhaDeAtividade({ entrada }: { entrada: EntradaDeAtividade }) {
  const conta = CONTAS.find((c) => c.id === entrada.contaId);
  const { icone, tom, texto } = DESFECHO[entrada.desfecho];

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Icone
          de={icone}
          tamanho="destaque"
          className={
            tom === 'automatico'
              ? 'text-signal-600'
              : tom === 'pendente'
                ? 'text-pendente'
                : 'text-rejeitado'
          }
        />

        <div className="min-w-0">
          <p className="text-titulo-de-card font-medium text-ink">{entrada.acao}</p>
          <p className="text-micro text-muted">
            {entrada.agente} · {conta?.nome}
          </p>
        </div>

        <span className="ml-auto text-micro text-muted">{entrada.quando}</span>
      </div>

      <Selo tom={tom}>{texto}</Selo>

      <p className="max-w-[68ch] text-corpo text-muted">{entrada.detalhe}</p>

      <div className="flex items-center gap-3">
        <Avatar nome={conta?.nome ?? 'Conta'} tamanho="sm" />
        <Link href="/contas" className={elo}>
          Abrir {conta?.nome}
        </Link>
      </div>
    </Card>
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
