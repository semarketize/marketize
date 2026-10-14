'use client';

import { Alerta, Card, NadaPendente, Selo } from '@marketize/ui';
import { AcaoComMotivo } from '../AcaoComMotivo';
import { alternarCampanhaDaConta } from '../acoes';

export type CampanhaNaTela = {
  id: string;
  estado: string;
  idNaMeta: string | undefined;
  verbaEmReais: string;
  periodo: string;
  erro: string | null;
};

/**
 * As campanhas da conta, com o que o cliente não vê: o erro da Meta e o id lá.
 *
 * **O interruptor chama a Meta.** Até aqui ele só mudava a tela — tanto aqui
 * quanto no portal do cliente (registrado como armadilha na L11 do
 * `tasks/todo.md`). Um interruptor que diz "pausada" enquanto a campanha
 * continua gastando é a única coisa pior que não conseguir pausar.
 */
export function ListaDeCampanhas({
  accountId,
  nomeDaConta,
  campanhas,
}: {
  accountId: string;
  nomeDaConta: string;
  campanhas: CampanhaNaTela[];
}) {
  if (campanhas.length === 0) {
    return (
      <NadaPendente
        titulo="Nenhuma campanha ainda"
        descricao={`${nomeDaConta} não subiu nenhuma campanha. Elas nascem na conversa, quando o cliente responde SIM.`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {campanhas.map((campanha) => {
        const noAr = campanha.estado === 'no_ar';
        const naMeta = campanha.idNaMeta !== undefined;

        return (
          <Card key={campanha.id} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Selo
                tom={
                  campanha.estado === 'no_ar'
                    ? 'aprovado'
                    : campanha.estado === 'falhou'
                      ? 'rejeitado'
                      : 'pendente'
                }
              >
                {ROTULO[campanha.estado] ?? campanha.estado}
              </Selo>
              <span className="text-apoio text-muted tabular-nums">
                {campanha.verbaEmReais} · {campanha.periodo}
              </span>
              {naMeta ? (
                <span className="ml-auto text-micro text-muted">Na Meta: {campanha.idNaMeta}</span>
              ) : null}
            </div>

            {/*
              O erro é o que o painel existe para mostrar: o cliente ouviu "não
              consegui subir, nada foi ligado nem gasto" e não viu isto.
            */}
            {campanha.erro === null ? null : (
              <Alerta tom="atencao">
                <strong>A Meta recusou:</strong> {campanha.erro}
              </Alerta>
            )}

            {naMeta && campanha.estado !== 'falhou' ? (
              <AcaoComMotivo
                rotulo={noAr ? 'Pausar na Meta' : 'Retomar na Meta'}
                verbo={noAr ? 'Pausar' : 'Retomar'}
                objeto={`a campanha da ${nomeDaConta}`}
                consequencia={
                  noAr
                    ? 'A campanha para de gastar agora. A mudança vai para a Meta antes de constar aqui.'
                    : 'A campanha volta a veicular dentro do orçamento que já tinha.'
                }
                placeholder={
                  noAr
                    ? 'Cliente ligou pedindo para parar: o custo por resultado disparou.'
                    : 'Cliente confirmou que quer voltar a anunciar.'
                }
                variante={noAr ? 'perigo' : 'primaria'}
                destrutiva={noAr}
                executar={(motivo) =>
                  alternarCampanhaDaConta({
                    accountId,
                    campanhaId: campanha.id,
                    pausar: noAr,
                    motivo,
                  })
                }
              />
            ) : (
              <p className="text-apoio text-muted">
                {naMeta
                  ? 'Campanha que falhou não liga nem desliga — ela nunca chegou a existir inteira na Meta.'
                  : 'Esta campanha não chegou a ser criada na Meta, então não há o que pausar.'}
              </p>
            )}
          </Card>
        );
      })}
    </div>
  );
}

const ROTULO: Record<string, string> = {
  no_ar: 'No ar',
  pausada: 'Pausada',
  falhou: 'Falhou',
  subindo: 'Subindo',
};
