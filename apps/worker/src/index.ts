/**
 * O worker — onde o produto atende.
 *
 * Por enquanto hospeda só o webhook do WhatsApp. É aqui que vão entrar os
 * agentes, a ingestão de métricas e os cron, e é por isso que ele é app
 * separado em vez de uma rota dentro do app cliente: o ciclo de deploy do
 * que atende a Meta não é o mesmo do que atende o navegador.
 */
export { criarWebhook, type Configuracao, type Dependencias } from './webhook';
export { registrarMensagemEm } from './registro-de-mensagens';
export { lerConfiguracao, ConfiguracaoInvalida } from './configuracao';
export {
  decidirResposta,
  parecePedidoDeAcao,
  type EstadoDeQuemFala,
  type Resposta,
} from './conversa';
