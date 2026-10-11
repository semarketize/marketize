import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { BETA_DE_RESERVA, MODELO } from './modelo';
import {
  aPartirDaPessoa,
  type Consumo,
  type Fala,
  type Modelo,
  type PedidoAoModelo,
  type RespostaDoModelo,
} from './porta';

/**
 * O adaptador da Anthropic — o único arquivo que importa o SDK.
 *
 * Três coisas que a API faz e que este arquivo não deixa passar adiante:
 *
 * 1. **Recusa chega como HTTP 200.** `stop_reason` é conferido antes de
 *    `content`, sempre.
 * 2. **A primeira mensagem tem de ser da pessoa.** O histórico é cortado nas
 *    últimas N falas, e o corte pode cair numa fala do agente.
 * 3. **Erro de rede é exceção no SDK.** Aqui ele vira `{ tipo: 'falhou' }`,
 *    porque quem chama precisa responder alguma coisa no WhatsApp de qualquer
 *    jeito.
 */
export function modeloAnthropic(
  // Injetável para o teste fixar o cliente e o relógio.
  cliente: Anthropic = new Anthropic(),
  agora: () => number = () => Date.now(),
): Modelo {
  return {
    async gerar<T>(pedido: PedidoAoModelo<T>): Promise<RespostaDoModelo<T>> {
      const inicio = agora();

      try {
        const mensagem = await cliente.beta.messages
          .stream({
            model: MODELO,
            max_tokens: pedido.maxTokens,
            betas: [BETA_DE_RESERVA],
            fallbacks: 'default',
            output_config: {
              effort: pedido.esforco,
              format: betaZodOutputFormat(pedido.saida),
            },
            system: [
              {
                type: 'text',
                text: pedido.sistemaEstavel,
                cache_control: { type: 'ephemeral' },
              },
              { type: 'text', text: pedido.sistemaVariavel },
            ],
            messages: mensagensDa(pedido.falas),
          })
          .finalMessage();

        const consumo: Consumo = {
          modelo: mensagem.model,
          tokensDeEntrada: mensagem.usage.input_tokens,
          tokensDeCacheLidos: mensagem.usage.cache_read_input_tokens ?? 0,
          tokensDeCacheEscritos: mensagem.usage.cache_creation_input_tokens ?? 0,
          tokensDeSaida: mensagem.usage.output_tokens,
          milissegundos: agora() - inicio,
        };

        registrar(pedido.agente, mensagem.stop_reason, consumo);

        if (mensagem.stop_reason === 'refusal') {
          return { tipo: 'falhou', motivo: 'recusa', consumo };
        }
        if (mensagem.stop_reason === 'max_tokens') {
          return { tipo: 'falhou', motivo: 'cortada', consumo };
        }

        // A API garante o formato; o `zod` confere de novo. `parsed_output`
        // nulo é o SDK dizendo que não conseguiu — e a segunda conferência é
        // o que pega uma regra do schema que o JSON Schema não expressa.
        const conferida = pedido.saida.safeParse(mensagem.parsed_output);
        if (!conferida.success) {
          return {
            tipo: 'falhou',
            motivo: 'fora_do_formato',
            consumo,
            detalhe: conferida.error.message,
          };
        }

        return { tipo: 'ok', saida: conferida.data, consumo };
      } catch (erro) {
        // A mensagem do SDK nomeia o problema (chave inválida, 429, 529) e é
        // o que torna o log acionável. O corpo da requisição não vai junto:
        // ele tem a conversa da pessoa.
        const detalhe = erro instanceof Error ? erro.message : String(erro);
        console.error(`[agente:${pedido.agente}] a chamada ao modelo falhou: ${detalhe}`);
        return { tipo: 'falhou', motivo: 'erro', detalhe };
      }
    },
  };
}

/**
 * O histórico no formato da API.
 *
 * Falas seguidas do mesmo lado são aceitas — a API junta. O que ela não aceita
 * é começar pelo agente, então as falas do agente antes da primeira da pessoa
 * saem.
 */
export function mensagensDa(falas: Fala[]): Anthropic.Beta.BetaMessageParam[] {
  return aPartirDaPessoa(falas).map((fala) => ({
    role: fala.papel === 'pessoa' ? 'user' : 'assistant',
    content: fala.texto,
  }));
}

/**
 * Uma linha de JSON por chamada — o monitoramento do AI-SPEC §7.
 *
 * `cacheLido` zerado em chamadas seguidas é o sinal de que alguém pôs um byte
 * variável no prompt estável. É a linha que se procura primeiro quando a
 * conta sobe.
 */
function registrar(agente: string, motivoDaParada: string | null, consumo: Consumo): void {
  console.log(
    JSON.stringify({
      evento: 'chamada_ao_modelo',
      agente,
      modelo: consumo.modelo,
      parada: motivoDaParada,
      entrada: consumo.tokensDeEntrada,
      cacheLido: consumo.tokensDeCacheLidos,
      cacheEscrito: consumo.tokensDeCacheEscritos,
      saida: consumo.tokensDeSaida,
      ms: consumo.milissegundos,
    }),
  );
}
