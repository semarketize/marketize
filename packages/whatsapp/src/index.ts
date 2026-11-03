/**
 * O canal do WhatsApp — o produto (ADR-0013).
 *
 * Este pacote é adapter, não domínio: ele fala o protocolo da Cloud API e
 * nada mais. Quem decide o que responder é o worker, e quem decide de quem é
 * o número é o banco. A fronteira existe para que o agente possa ser testado
 * sem a Meta, e para que trocar de provedor um dia seja trocar este pacote.
 */
export { assinaturaConfere } from './assinatura';
export { responderVerificacao } from './verificacao';
export { mensagensDe, avisosDe, type MensagemRecebida, type AvisoDeEntrega } from './payload';
export {
  enviarCodigoDeVerificacao,
  enviarImagem,
  enviarTexto,
  marcarComoLida,
  FalhaDeEnvio,
  type CodigoEnviado,
  type ConfiguracaoDeEnvio,
} from './envio';
export { bloquearNoWhatsApp, desbloquearNoWhatsApp, type ResultadoDoBloqueio } from './bloqueio';
export { grafiasDoNumero, paraE164, telefoneDigitado } from './telefone';
export {
  baixarMidia,
  formatoDoAudio,
  MidiaGrandeDemais,
  MAXIMO_DE_MIDIA_EM_BYTES,
  type MidiaBaixada,
} from './midia';
