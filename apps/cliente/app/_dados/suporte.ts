import 'server-only';

import { abrirExcecao, type TipoDeExcecao } from '@marketize/db';
import { banco } from './banco';
import { abrirSessao } from './sessao';

/**
 * O pedido de ajuda do portal — a metade cliente do canal de operação.
 *
 * **Até aqui este caminho não entregava nada a ninguém.** O modal respondia
 * "Pedido enviado · em até 4 horas úteis" depois de um `setTimeout`, e não
 * havia tabela de solicitações. Pior: é o mesmo modal que o
 * `fluxo-e-navegacao.md` §7 chama de "escape humano na terceira falha", o
 * único caminho desenhado para quem travou na conexão com a Meta — o gargalo
 * dos 40% do funil.
 *
 * As chaves aqui nunca colidem com as do worker (`apps/worker/src/excecoes.ts`)
 * porque toda chave começa pelo tipo, e os tipos dos dois lados são disjuntos.
 */

/** Só os dois tipos que o portal abre. Nada mais entra por aqui. */
const TIPOS_DO_PORTAL = {
  conexao: 'conexao_travada',
  ajuda: 'pedido_de_ajuda',
} as const satisfies Record<string, TipoDeExcecao>;

export type ResultadoDoPedido =
  | { tipo: 'aberto' }
  /** Sessão vencida no meio do modal. A tela manda entrar de novo. */
  | { tipo: 'sem_sessao' }
  | { tipo: 'falhou' };

export type Pedido = {
  /**
   * Gerado quando o modal abre, e **é ele que impede o pedido duplicado sem
   * juntar pedidos diferentes**.
   *
   * Clicar duas vezes manda a mesma chave, e o índice único conta mais uma
   * vez em vez de criar linha. Abrir o modal de novo gera outro, e um assunto
   * novo é uma exceção nova — que é o certo: dedupar por tipo faria o segundo
   * pedido de ajuda da pessoa sumir, com o texto dele.
   */
  pedidoId: string;
  /** A classificação que o modal oferece. Vazio quando a pessoa não escolheu. */
  classificacao: string;
  descricao: string;
  /** Onde a pessoa estava quando pediu. O modal preenche, ela não digita. */
  sobre?: string | undefined;
  /** Quantos anexos ela escolheu. Os arquivos em si ainda não sobem (L13). */
  anexos?: number | undefined;
};

export async function pedirAjuda(pedido: Pedido): Promise<ResultadoDoPedido> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return { tipo: 'sem_sessao' };

  const daConexao = pedido.classificacao === 'conexao';

  try {
    await abrirExcecao(banco(), {
      chave: `${daConexao ? TIPOS_DO_PORTAL.conexao : TIPOS_DO_PORTAL.ajuda}:${pedido.pedidoId}`,
      tipo: daConexao ? TIPOS_DO_PORTAL.conexao : TIPOS_DO_PORTAL.ajuda,
      // **Alta, e é o único item da fila onde uma pessoa pediu uma pessoa.** O
      // modal mostrou "em até 4 horas úteis" antes de ela escrever; a fila
      // ordena por idade, e a severidade é o que diz a quem abre o painel que
      // este tem prazo prometido.
      severidade: 'alta',
      resumo: resumoDoPedido(pedido, daConexao),
      detalhe: {
        descricao: pedido.descricao,
        classificacao: pedido.classificacao,
        ...(pedido.sobre === undefined ? {} : { sobre: pedido.sobre }),
        ...(pedido.anexos === undefined || pedido.anexos === 0
          ? {}
          : {
              // O arquivo não sobe ainda (`Galeria.tsx` também não sobe
              // nenhum byte). Registrar a contagem evita o pior caso: a
              // pessoa dizer "mandei a print" e quem atende não saber que
              // existia print para pedir de novo.
              anexosQueNaoSubiram: pedido.anexos,
            }),
      },
      accountId: sessao.accountId,
    });
    return { tipo: 'aberto' };
  } catch (erro) {
    console.error('[suporte] não consegui abrir o pedido de ajuda', erro);
    return { tipo: 'falhou' };
  }
}

/**
 * A primeira linha do cartão na fila do operador.
 *
 * `sobre` vem na frente quando existe, porque é a informação que decide se o
 * operador sabe o que fazer antes de abrir o detalhe — "a conexão falhou duas
 * vezes" diz mais que as primeiras palavras do texto livre.
 */
function resumoDoPedido(pedido: Pedido, daConexao: boolean): string {
  if (daConexao) return 'Travou na conexão com a Meta e pediu que a equipe conecte';
  if (pedido.sobre !== undefined && pedido.sobre.trim() !== '') {
    return `Pedido de ajuda em ${pedido.sobre}`;
  }
  const primeiraLinha = pedido.descricao.trim().split('\n')[0] ?? '';
  return primeiraLinha === ''
    ? 'Pedido de ajuda pelo portal'
    : `Pedido de ajuda: ${primeiraLinha.slice(0, 120)}`;
}
