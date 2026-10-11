import Anthropic from '@anthropic-ai/sdk';
import { modeloAnthropic } from './anthropic';
import { modeloOpenRouter } from './openrouter';
import type { Modelo } from './porta';

/**
 * O modelo, conforme as chaves do ambiente — ADR-0019 §1.
 *
 * Com `OPENROUTER_API_KEY`, o OpenRouter, com um modelo por tarefa. Senão, com
 * `ANTHROPIC_API_KEY`, a Anthropic direto. Sem nenhuma, nada — e um aviso alto.
 *
 * **Sem chave, o produto continua de pé.** O worker cai nas respostas fixas de
 * `decidirResposta`: a pessoa recebe resposta, o cadastro funciona, e o log
 * diz na subida por que o agente não está pensando. É a mesma escolha do
 * `/asaas` sem token — derrubar o processo tiraria o pagamento do ar por causa
 * da IA.
 */
export function modeloDoAmbiente(env: NodeJS.ProcessEnv = process.env): Modelo | undefined {
  const openRouter = env['OPENROUTER_API_KEY']?.trim();
  if (openRouter !== undefined && openRouter !== '') {
    return modeloOpenRouter({ chave: openRouter });
  }

  const anthropic = env['ANTHROPIC_API_KEY']?.trim();
  if (anthropic !== undefined && anthropic !== '') {
    return modeloAnthropic(new Anthropic({ apiKey: anthropic }));
  }

  console.warn(
    '[agente] nem OPENROUTER_API_KEY nem ANTHROPIC_API_KEY estão definidas: o WhatsApp responde com as mensagens fixas, sem IA.',
  );
  return undefined;
}
