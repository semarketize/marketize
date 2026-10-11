import type { Modelo, PedidoAoModelo, RespostaDoModelo } from './porta';

/**
 * Um modelo de mentira, para teste — de qualquer pacote.
 *
 * Exportado num caminho próprio (`@marketize/agents/teste`) e não no índice:
 * código de produção que importa do índice não o alcança por descuido.
 *
 * Responde com o que a fila mandar, na ordem, e guarda cada pedido que recebeu
 * — é o que deixa o teste conferir o que foi mandado ao modelo, e não só o que
 * voltou.
 */
export type ModeloFalso = Modelo & {
  pedidos: PedidoAoModelo<unknown>[];
  responder(resposta: RespostaDoModelo<unknown>): void;
};

export const CONSUMO_DE_TESTE = {
  modelo: 'modelo-de-teste',
  tokensDeEntrada: 1200,
  tokensDeCacheLidos: 3000,
  tokensDeCacheEscritos: 0,
  tokensDeSaida: 300,
  milissegundos: 5,
};

export function modeloFalso(): ModeloFalso {
  const fila: RespostaDoModelo<unknown>[] = [];
  const pedidos: PedidoAoModelo<unknown>[] = [];

  return {
    pedidos,
    responder(resposta) {
      fila.push(resposta);
    },
    gerar<T>(pedido: PedidoAoModelo<T>): Promise<RespostaDoModelo<T>> {
      pedidos.push(pedido as PedidoAoModelo<unknown>);
      const proxima = fila.shift();
      if (proxima === undefined) {
        throw new Error('modeloFalso: nenhuma resposta enfileirada para este pedido.');
      }
      return Promise.resolve(proxima as RespostaDoModelo<T>);
    },
  };
}
