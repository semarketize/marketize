/**
 * Que modelo responde cada tarefa — ADR-0019.
 *
 * Pelo OpenRouter, cada tarefa usa o seu: a conversa no WhatsApp, que é de
 * longe o maior volume, vai num modelo barato e rápido; o Estrategista e o
 * Gestor de Mídia, que decidem onde vai o dinheiro do cliente, num modelo
 * grande. Cada linha pode ser trocada por variável de ambiente, sem deploy de
 * código — mas **só depois de rodar a avaliação** (`pnpm --filter
 * @marketize/agents avaliar`).
 *
 * A reserva é o modelo que o OpenRouter tenta quando o principal falha (erro,
 * sobrecarga, limite de uso, moderação). Cobra-se o que respondeu.
 */
export type Tarefa = 'conversa' | 'estrategista' | 'gestor_de_midia';

export const MODELOS_POR_TAREFA: Record<Tarefa, { principal: string; reserva: string }> = {
  conversa: { principal: 'anthropic/claude-haiku-5.5', reserva: 'openai/gpt-6-luna' },
  estrategista: { principal: 'anthropic/claude-opus-5.5', reserva: 'anthropic/claude-sonnet-5.5' },
  gestor_de_midia: {
    principal: 'anthropic/claude-opus-5.5',
    reserva: 'anthropic/claude-sonnet-5.5',
  },
};

const VARIAVEL_DA_TAREFA: Record<Tarefa, string> = {
  conversa: 'MODELO_CONVERSA',
  estrategista: 'MODELO_ESTRATEGISTA',
  gestor_de_midia: 'MODELO_GESTOR_DE_MIDIA',
};

/**
 * Os modelos de uma tarefa, em ordem de tentativa.
 *
 * A variável troca só o principal: a reserva continua a da tabela, para a
 * troca de um não deixar a tarefa sem rede de segurança.
 */
export function modelosDaTarefa(tarefa: Tarefa, env: NodeJS.ProcessEnv = process.env): string[] {
  const { principal, reserva } = MODELOS_POR_TAREFA[tarefa];
  const escolhido = env[VARIAVEL_DA_TAREFA[tarefa]]?.trim();
  const primeiro = escolhido === undefined || escolhido === '' ? principal : escolhido;
  return primeiro === reserva ? [primeiro] : [primeiro, reserva];
}

/**
 * O modelo quando a chamada vai direto à Anthropic, sem o OpenRouter.
 *
 * É o segundo adaptador, mantido como alternativa (ADR-0019 §1): vale quando
 * só `ANTHROPIC_API_KEY` está no ambiente. O ADR-0004 fixou `claude-opus-5`; a
 * emenda de 11/10/2026 passou ao sucessor, `claude-opus-5-5`.
 */
export const MODELO = 'claude-opus-5-5';

/**
 * Recusa vira nova tentativa em outro modelo, dentro da mesma chamada — na
 * API da Anthropic. O cabeçalho é o da forma `'default'`; o da forma em lista
 * é outro, e trocá-los dá 400.
 */
export const BETA_DE_RESERVA = 'server-side-fallback-2026-07-01';
