import { z } from 'zod';
import type { Modelo } from './porta';

/**
 * Ouvir a mensagem de voz — ADR-0022.
 *
 * **A transcrição vem antes de tudo, e sozinha.** O caminho óbvio seria mandar
 * o áudio junto do pedido da conversa e deixar o modelo dela ouvir e decidir
 * de uma vez — uma chamada em vez de duas. Está errado por três motivos, e o
 * terceiro é o decisivo:
 *
 *  1. **O principal da conversa não aceita áudio.** O `gpt-6-luna` lê texto,
 *     imagem e arquivo; mandar voz para ele é recusa do OpenRouter. Ouvir na
 *     conversa obrigaria a trocar o modelo dela por mensagem, e com isso a
 *     avaliação deixaria de valer para metade das mensagens.
 *  2. **A conversa é histórico de texto.** Transcrito aqui, o que a pessoa
 *     disse entra em `conversa_mensagens` como fala dela, e a próxima volta
 *     continua de onde parou. Ouvido lá dentro, o áudio teria de ser reenviado
 *     em cada volta, ou a conversa esqueceria o que foi dito em voz.
 *  3. **Metade do produto decide antes do modelo.** O SIM que sobe a campanha,
 *     o PAUSAR, o "como estão meus anúncios" — todos são reconhecidos pelo
 *     código, antes de qualquer IA, de propósito: a pausa não pode depender de
 *     crédito de IA. Transcrevendo primeiro, **a voz atravessa o produto
 *     inteiro**: dizer "sim" num áudio sobe a campanha pelo mesmo caminho que
 *     digitar SIM. Ouvindo dentro da conversa, nada disso funcionaria por voz.
 *
 * O custo da segunda chamada é US$ 0,0001 numa mensagem de onze segundos —
 * menos que o recibo de leitura que a gente manda de graça.
 */
const SaidaDaTranscricao = z.object({
  /**
   * O que a pessoa disse, em português, sem interpretação.
   *
   * Vazio quando não há fala nenhuma — áudio mudo, música, barulho. É um caso
   * real: gente aperta o microfone sem querer.
   */
  transcricao: z
    .string()
    .describe('O que foi dito, palavra por palavra. Vazio se não houver fala.'),
});

const INSTRUCAO = `Você transcreve mensagens de voz de donos de negócio brasileiros para uma agência de marketing.

Escreva **exatamente o que a pessoa disse**, em português do Brasil, com pontuação, sem resumir, sem corrigir o jeito de falar e sem acrescentar nada.

Valores em dinheiro viram número e moeda como foram ditos: "cinquenta reais por dia" → "R$ 50 por dia".

Se não houver fala — silêncio, música, barulho, um toque sem querer no microfone —, devolva a transcrição vazia. Não descreva o som, não invente conteúdo.`;

export type Ouvido =
  | { tipo: 'ouviu'; texto: string }
  /** Áudio sem fala: a pessoa precisa saber disso, e não é erro nosso. */
  | { tipo: 'sem_fala' }
  | { tipo: 'falhou'; detalhe: string };

/**
 * O áudio em texto.
 *
 * `maxTokens` em 2000 porque transcrição é saída longa e o teto conta o
 * raciocínio: cortar no meio devolveria meia frase, que é pior que não ouvir —
 * meia frase parece uma frase.
 */
export async function ouvirAudio(
  modelo: Modelo,
  audio: { base64: string; formato: string },
): Promise<Ouvido> {
  const resposta = await modelo.gerar({
    agente: 'transcricao',
    esforco: 'low',
    maxTokens: 2000,
    sistemaEstavel: INSTRUCAO,
    sistemaVariavel: '',
    falas: [{ papel: 'pessoa', texto: '' }],
    audio,
    saida: SaidaDaTranscricao,
  });

  if (resposta.tipo !== 'ok') {
    return { tipo: 'falhou', detalhe: resposta.detalhe ?? resposta.motivo };
  }

  const texto = resposta.saida.transcricao.trim();
  return texto === '' ? { tipo: 'sem_fala' } : { tipo: 'ouviu', texto };
}
