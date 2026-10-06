'use server';

import { abrirSessao } from '../../_dados/sessao';
import {
  criarPagamentoDoPedido,
  estadoDoPagamento,
  provedorEhAndaime,
  type EstadoDoPagamento,
  type PagamentoCriado,
} from '../../_dados/pagamento';

/**
 * As ações do wizard de subir campanha — ADR-0018.
 *
 * **Nenhuma delas aceita o valor da taxa.** O que atravessa é a verba
 * declarada; quem aplica a faixa é o servidor. É o invariante em forma de
 * assinatura: não existe parâmetro por onde um valor adulterado entre.
 */

export type RespostaDoPagamento =
  | ({ ok: true; andaime: boolean } & PagamentoCriado)
  | { ok: false; motivo: 'sem_sessao' | 'verba_invalida' | 'falha_no_provedor' };

/**
 * Cria o pedido e devolve o PIX, para o modal mostrar sem sair dele.
 *
 * A verba vem em **centavos inteiros**, do `centavosDe` da máscara. Número e
 * não string formatada: converter "R$ 1.700,00" de novo aqui seria um segundo
 * parser do mesmo formato, e dois parsers é onde um deles diverge.
 */
export async function pedirPagamento({
  plano,
  verbaEmCentavos,
  oQue,
  observacao,
}: {
  plano?: string;
  verbaEmCentavos: number;
  oQue?: string;
  observacao?: string;
}): Promise<RespostaDoPagamento> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return { ok: false, motivo: 'sem_sessao' };

  // A verba é o único número que vem de fora, então é o único que precisa de
  // guarda aqui. Inteiro, positivo e com teto: `Number.MAX_SAFE_INTEGER` numa
  // multiplicação de faixa produz resultado sem significado.
  if (
    !Number.isInteger(verbaEmCentavos) ||
    verbaEmCentavos <= 0 ||
    verbaEmCentavos > 100_000_000_00
  ) {
    return { ok: false, motivo: 'verba_invalida' };
  }

  try {
    const criado = await criarPagamentoDoPedido({
      accountId: sessao.accountId,
      ...(plano === undefined || plano === '' ? {} : { plano }),
      verbaDeclarada: verbaEmCentavos,
      briefing: {
        ...(oQue === undefined || oQue.trim() === '' ? {} : { oQue: oQue.trim() }),
        ...(observacao === undefined || observacao.trim() === ''
          ? {}
          : { observacao: observacao.trim() }),
      },
    });

    return { ok: true, andaime: provedorEhAndaime(), ...criado };
  } catch (erro) {
    // O erro do provedor é específico e acionável, e some se virar só um
    // booleano na tela. Ele vai para o log do servidor; a pessoa vê a frase.
    console.error('[pagamento] falha ao criar cobrança', erro);
    return { ok: false, motivo: 'falha_no_provedor' };
  }
}

/**
 * O que o modal pergunta de três em três segundos.
 *
 * **Só lê.** Nada aqui marca pagamento: quem escreve é o webhook, server-side,
 * e é isso que mantém o invariante de que nenhum caminho vindo do cliente
 * transiciona dinheiro.
 */
export async function conferirPagamento(referencia: string): Promise<EstadoDoPagamento> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return { situacao: 'indisponivel' };

  return estadoDoPagamento(
    { accountId: sessao.accountId, userId: sessao.userId },
    referencia,
  );
}
