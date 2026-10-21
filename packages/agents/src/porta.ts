import type { z } from 'zod';
import type { Tarefa } from './modelo';

/**
 * A porta do modelo de linguagem.
 *
 * **Só um arquivo do projeto fala com um provedor de modelo:**
 * `openrouter.ts` (ADR-0019). É a mesma fronteira de
 * `packages/pagamento` e `packages/whatsapp`: o que fica do lado de cá é
 * testável sem rede e sem gastar nada, e trocar de provedor é trocar o
 * adaptador.
 *
 * O que a porta expõe é o que os agentes precisam — e não o que a API
 * oferece. Uma opção a mais aqui é superfície que alguém vai usar antes de
 * haver decisão sobre ela.
 */

/** Uma linha da conversa, do ponto de vista do produto. */
export type Fala = { papel: 'pessoa' | 'agente'; texto: string };

export type Esforco = 'low' | 'medium' | 'high';

export type PedidoAoModelo<T> = {
  /** Quem está pedindo. Escolhe o modelo (ADR-0019) e vai para o log e para o custo. */
  agente: Tarefa;
  esforco: Esforco;
  /** Conta o raciocínio também — teto baixo corta a resposta no meio. */
  maxTokens: number;
  /**
   * Igual para todo mundo, e termina no ponto de cache (ADR-0004 §5).
   *
   * **Nenhum byte que varia por pessoa pode entrar aqui.** Um nome, uma data,
   * uma ordem de chave instável — qualquer um invalida o cache de todas as
   * chamadas, em silêncio, e o custo de entrada multiplica.
   */
  sistemaEstavel: string;
  /** O que varia por pessoa. Vem depois do ponto de cache. */
  sistemaVariavel: string;
  falas: Fala[];
  /**
   * O áudio da última fala da pessoa, quando ela mandou voz.
   *
   * Vai como parte de conteúdo na mensagem dela, ao lado do texto — e **só
   * alguns modelos aceitam** (ver `MODELOS_POR_TAREFA.transcricao`). Mandar
   * áudio para um modelo que não lê volta como recusa do OpenRouter, não como
   * resposta ruim.
   */
  audio?: { base64: string; formato: string } | undefined;
  /** A forma da resposta. A API obriga o formato; o `zod` confere na chegada. */
  saida: z.ZodType<T>;
};

/** O que a chamada custou. Gravado junto com a fala, porque o ADR-0004 manda medir. */
export type Consumo = {
  /** O modelo que respondeu — pode ser o de reserva, se o principal recusou. */
  modelo: string;
  tokensDeEntrada: number;
  tokensDeCacheLidos: number;
  tokensDeCacheEscritos: number;
  tokensDeSaida: number;
  milissegundos: number;
  /** O que a chamada custou, quando o provedor informa (o OpenRouter informa). */
  custoEmDolar?: number;
};

export type MotivoDaFalha =
  /** O modelo recusou, inclusive depois do de reserva. */
  | 'recusa'
  /** Bateu no `maxTokens`. A saída está incompleta. */
  | 'cortada'
  /** Chegou, mas não confere com o schema. */
  | 'fora_do_formato'
  /** Rede, 5xx, chave inválida, limite de taxa. */
  | 'erro';

export type RespostaDoModelo<T> =
  | { tipo: 'ok'; saida: T; consumo: Consumo }
  | { tipo: 'falhou'; motivo: MotivoDaFalha; consumo?: Consumo; detalhe?: string };

/**
 * O contrato.
 *
 * **Falha é valor, não exceção.** Uma recusa chega da API como HTTP 200, e o
 * erro clássico é tratá-la como sucesso. Com a falha no tipo de retorno, quem
 * chama é obrigado pelo compilador a decidir o que fazer em cada caso — e no
 * WhatsApp a resposta para todos eles é a mesma: nunca ficar em silêncio.
 */
export type Modelo = {
  gerar<T>(pedido: PedidoAoModelo<T>): Promise<RespostaDoModelo<T>>;
};

/**
 * O histórico a partir da primeira fala da pessoa.
 *
 * As APIs de chat não aceitam conversa que começa pelo assistente, e o corte
 * nas últimas N falas pode cair justamente numa fala do agente.
 */
export function aPartirDaPessoa(falas: Fala[]): Fala[] {
  const primeira = falas.findIndex((fala) => fala.papel === 'pessoa');
  return primeira === -1 ? [] : falas.slice(primeira);
}
