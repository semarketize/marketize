/**
 * O provedor de pagamento — ADR-0018.
 *
 * Este pacote é adapter, não domínio: ele fala o protocolo do Asaas e nada
 * mais. As regras de prazo de uma cobrança vivem em `@marketize/core/cobranca`,
 * e quem decide o que fazer com um pagamento confirmado é o worker.
 *
 * A fronteira existe para que o fluxo de cobrança possa ser testado sem o
 * Asaas, e para que a decisão do cartão — que o ADR-0018 deixou em aberto —
 * seja respondível depois sem tocar nos apps.
 */
export {
  FalhaDoProvedor,
  type EstadoNoProvedor,
  type NovaCobranca,
  type NovoCliente,
  type Pix,
  type ProvedorDePagamento,
} from './porta';
export { provedorAsaas, estadoDe, type ConfiguracaoDoAsaas } from './asaas';
export { provedorDeAndaime, type Andaime } from './andaime';
export { clienteDaConta, provedorDoAmbiente } from './cliente';
export { tokenConfere, eventoDe, type EventoDePagamento } from './webhook';
