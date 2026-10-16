import Link from 'next/link';
import { CabecalhoDePagina, NadaPendente, SecaoDePagina, elo } from '@marketize/ui';
import { carregarConta } from '../dados';
import { atividadeDaConta } from '../../../../_dados/atividade';
import { LinhaDeAtividade } from '../../../atividade/LinhaDeAtividade';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Atividade · ${conta.nome} · Gestor` };
}

/**
 * O que o **agente** fez nesta conta — não o que a equipe fez, que é a aba de
 * auditoria.
 *
 * As duas convivem de propósito, e a distinção precisa estar escrita para não
 * ser "simplificada" depois: rastrear uma decisão de máquina sobre verba e
 * rastrear um acesso humano a dado de cliente são investigações diferentes,
 * feitas por pessoas diferentes, em momentos diferentes.
 */
export default async function AtividadeDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const atividade = await atividadeDaConta(conta.id);

  const aguardando = atividade.filter((a) => a.desfecho === 'aguardando').length;

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <CabecalhoDePagina
        titulo="Atividade dos agentes"
        descricao={`Toda intenção emitida sobre a conta de ${conta.nome}, inclusive a que a política recusou.`}
        acao={
          <Link href={`/contas/${conta.id}/autonomia`} className={elo}>
            Ver a política desta conta
          </Link>
        }
      />

      {atividade.length === 0 ? (
        <NadaPendente
          titulo="Nenhuma intenção registrada"
          descricao="Os agentes ainda não agiram sobre esta conta. Acontece enquanto o contexto ou o plano não estiverem prontos."
        />
      ) : (
        <SecaoDePagina
          titulo="Histórico"
          descricao={
            aguardando > 0
              ? `Da mais recente para a mais antiga. ${String(aguardando)} ${aguardando === 1 ? 'intenção espera' : 'intenções esperam'} aprovação.`
              : 'Da mais recente para a mais antiga.'
          }
        >
          <div className="flex flex-col gap-4">
            {atividade.map((entrada) => (
              // `mostrarConta={false}`: o nome já está na barra de contexto e
              // na sidebar, e o link "Abrir" levaria para onde já se está.
              <LinhaDeAtividade key={entrada.id} entrada={entrada} />
            ))}
          </div>
        </SecaoDePagina>
      )}
    </div>
  );
}
