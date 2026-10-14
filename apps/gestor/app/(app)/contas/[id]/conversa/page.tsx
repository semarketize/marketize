import { CabecalhoDePagina, NadaPendente, SecaoDePagina } from '@marketize/ui';
import { carregarConta } from '../dados';
import { conversaDaConta } from '../../../../_dados/suporte';
import { Conversa } from './Conversa';
import { BlocoDeEntrada } from './BlocoDeEntrada';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Conversa · ${conta.nome} · Gestor` };
}

/**
 * A conversa do cliente com o agente, e o que destrava quem está travado.
 *
 * **É a tela que faltava para o painel servir de suporte.** O histórico já
 * existia no banco desde a migration 0005 e nenhuma tela o mostrava: para
 * saber o que um cliente tinha escrito era preciso consultar o banco à mão.
 *
 * O bloco de entrada fica aqui, e não numa tela própria, porque é a mesma
 * pergunta: alguém não está conseguindo usar o produto, e o operador precisa
 * ver o que aconteceu e agir — sem trocar de aba entre uma coisa e outra.
 */
export default async function ConversaDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const conversa = await conversaDaConta(conta.id);

  if (conversa === undefined) {
    return (
      <div className="flex flex-col gap-10">
        <CabecalhoDePagina
          titulo="Conversa"
          descricao={`O que ${conta.nome} falou com o agente, e o que destrava quem travou.`}
        />
        {/*
          Conta sem contato acontece de verdade: o cadastro pelo site cria
          usuário e conta juntos, e o vínculo com o número vem do WhatsApp.
          Dizer o que falta é melhor que uma tela vazia.
        */}
        <NadaPendente
          titulo="Esta conta não tem um número ligado"
          descricao="Ninguém desta conta falou com o agente ainda, então não há conversa nem entrada para diagnosticar."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Conversa"
        descricao={`O que ${conta.nome} falou com o agente, e o que destrava quem travou.`}
      />

      <SecaoDePagina
        titulo="A conversa"
        descricao={`Pelo WhatsApp ${conversa.telefone}. As últimas mensagens, da mais antiga para a mais nova.`}
      >
        <Conversa
          accountId={conta.id}
          nomeDaConta={conta.nome}
          falas={conversa.falas.map((fala) => ({
            id: fala.id,
            papel: fala.papel,
            texto: fala.texto,
            quando: fala.criadoEm.toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            }),
          }))}
          {...(conversa.entrada.janelaAbertaAte === undefined
            ? {}
            : { janelaAbertaAte: conversa.entrada.janelaAbertaAte.toISOString() })}
          {...(conversa.atendimento === undefined
            ? {}
            : {
                atendimento: {
                  desde: conversa.atendimento.assumidoEm.toISOString(),
                  motivo: conversa.atendimento.motivo,
                  devolveEm: conversa.atendimento.devolveEm.toISOString(),
                },
              })}
        />
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Entrar no portal"
        descricao="Por que o código não funcionou, e o que fazer a respeito."
      >
        <BlocoDeEntrada
          accountId={conta.id}
          nomeDaConta={conta.nome}
          {...(conversa.entrada.pedido === undefined
            ? {}
            : {
                pedido: {
                  finalidade: conversa.entrada.pedido.finalidade,
                  criadoEm: conversa.entrada.pedido.criadoEm.toISOString(),
                  expiraEm: conversa.entrada.pedido.expiraEm.toISOString(),
                  usado: conversa.entrada.pedido.usado,
                  tentativas: conversa.entrada.pedido.tentativas,
                  esgotado: conversa.entrada.pedido.esgotado,
                },
              })}
        />
      </SecaoDePagina>
    </div>
  );
}
