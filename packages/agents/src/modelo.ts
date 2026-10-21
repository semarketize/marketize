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
export type Tarefa = 'conversa' | 'estrategista' | 'gestor_de_midia' | 'transcricao';

export const MODELOS_POR_TAREFA: Record<Tarefa, { principal: string; reserva: string }> = {
  /**
   * A conversa saiu da Anthropic em 14/10/2026 (ADR-0019, emenda), e não por
   * preferência: o esquema de saída da conversa, com os quatro blocos, faz o
   * OpenRouter **não rotear** para a Anthropic. O Haiku era o principal no
   * papel e nunca respondeu uma mensagem — quem atendia era esta reserva, em
   * silêncio. Medido por chamada, ela também é a mais barata das três
   * candidatas, e a que menos erra a intenção.
   *
   * A reserva é de outro fornecedor de propósito: reserva na mesma família do
   * principal não é rede de segurança.
   */
  conversa: { principal: 'openai/gpt-6-luna', reserva: 'google/gemini-2.5-flash-lite' },
  /**
   * Ouvir a mensagem de voz — ADR-0022.
   *
   * **A escolha é por capacidade, não por preço: quase nenhum modelo aceita
   * áudio.** Dos 46 que aceitam no OpenRouter, o `gemini-2.5-flash-lite` é o
   * mais barato que também serve a conversa — e já era a reserva dela, então
   * nenhum fornecedor novo entra na conta. O `gpt-6-luna`, principal da
   * conversa, **não aceita áudio**: por isso a transcrição é tarefa própria, e
   * não um parâmetro da conversa.
   *
   * Medido em 20/10/2026 com fala de 11 segundos em português: US$ 0,0001 por
   * mensagem de voz, transcrição e extração juntas.
   *
   * A reserva é o irmão maior, não outro fornecedor: trocar de fornecedor aqui
   * trocaria também quem pode ler o áudio, e a lista de quem pode é curta.
   */
  transcricao: {
    principal: 'google/gemini-2.5-flash-lite',
    reserva: 'google/gemini-3.1-flash-lite',
  },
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
  transcricao: 'MODELO_TRANSCRICAO',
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
