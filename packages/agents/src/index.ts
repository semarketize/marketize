/**
 * Os agentes — `docs/AI-SPEC-agente.md`.
 *
 * O que sai daqui é função de domínio — responder uma mensagem, escrever um
 * plano —, nunca o provedor. Quem chama não sabe que existe OpenRouter do outro lado,
 * e é isso que deixa o worker testável sem rede e sem gastar nada.
 */
export type { Consumo, Fala, Modelo, MotivoDaFalha, RespostaDoModelo } from './porta';
export { MODELOS_POR_TAREFA, modelosDaTarefa, type Tarefa } from './modelo';
export { modeloDoAmbiente } from './ambiente';
export {
  BRIEFING_VAZIO,
  CAMPOS,
  ROTULOS,
  estaCompleto,
  faltando,
  mesclar,
  type Briefing,
  type CampoDoBriefing,
} from '@marketize/core/briefing';
export {
  responderNaConversa,
  type CampanhaNaConversa,
  type EntradaDaConversa,
  type EstadoDoPlano,
  type IntencaoNaConversa,
  type NegocioNaConversa,
  type QuemFala,
  type RespostaDaConversa,
} from './conversa';
export { escreverPlano, type PlanoEscrito, type ResultadoDoEstrategista } from './estrategista';
export { ouvirAudio, type Ouvido } from './transcricao';
