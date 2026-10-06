import { timingSafeEqual } from 'node:crypto';
import type { EstadoNoProvedor } from './porta';
import { estadoDe } from './asaas';

/**
 * O lado de receber do Asaas.
 *
 * **O webhook é a única fonte da verdade sobre dinheiro.** O invariante do
 * projeto diz que campanha só transiciona por webhook server-side, e a
 * consulta que o modal faz enquanto a pessoa espera só lê. Este arquivo é
 * protocolo: ele diz o que chegou. Quem decide o que fazer é o worker.
 */

/** O que nos interessa de um evento, já traduzido para o nosso vocabulário. */
export type EventoDePagamento = {
  /**
   * O id do evento, que é a chave de idempotência.
   *
   * O Asaas reentrega quando não recebe 200 a tempo, e o invariante diz que
   * todo webhook é idempotente. A chave vai para `webhook_eventos` com
   * `unique` — a garantia mora no banco, não num `if` em memória, porque em
   * Workers cada instância tem a sua memória e o `if` deixa de contar.
   */
  idDoEvento: string;
  tipo: string;
  idNoProvedor: string;
  /** O nosso `referencia_publica`, que viajou no `externalReference`. */
  referenciaExterna: string | undefined;
  estado: EstadoNoProvedor;
  /** Em centavos inteiros, de volta da borda. */
  valor: number | undefined;
};

/**
 * Confere o token que o Asaas manda em `asaas-access-token`.
 *
 * O Asaas não assina o corpo com HMAC como a Meta faz; ele devolve um token
 * fixo que a gente configura no painel deles. É mais fraco, e por isso a
 * comparação é em **tempo constante** de todo jeito: comparar com `===` vaza,
 * pelo tempo de resposta, quantos bytes iniciais coincidiram, e é assim que se
 * descobre um token válido por tentativa.
 */
export function tokenConfere({
  cabecalho,
  esperado,
}: {
  cabecalho: string | null | undefined;
  esperado: string;
}): boolean {
  if (cabecalho === null || cabecalho === undefined || cabecalho === '') return false;

  const recebido = Buffer.from(cabecalho, 'utf8');
  const alvo = Buffer.from(esperado, 'utf8');

  // `timingSafeEqual` estoura quando os tamanhos diferem, e o estouro em si
  // já é o vazamento que a função existe para evitar.
  if (recebido.length !== alvo.length) return false;

  return timingSafeEqual(recebido, alvo);
}

/**
 * Lê o corpo de um webhook do Asaas.
 *
 * Devolve `undefined` quando o payload não tem o que precisamos, em vez de
 * lançar: um evento malformado não deve derrubar a rota, porque o Asaas
 * reentrega o que não recebeu 200 e um 500 nosso viraria uma fila que não
 * drena. Quem chama responde 200 e registra.
 */
export function eventoDe(corpo: unknown): EventoDePagamento | undefined {
  if (typeof corpo !== 'object' || corpo === null) return undefined;

  const { id, event, payment } = corpo as {
    id?: unknown;
    event?: unknown;
    payment?: { id?: unknown; status?: unknown; externalReference?: unknown; value?: unknown };
  };

  if (typeof event !== 'string' || payment === undefined) return undefined;
  if (typeof payment.id !== 'string') return undefined;

  /*
    Sem `id` no evento, a chave de idempotência cai no par evento+cobrança.

    O Asaas manda `id` no envelope, mas nem toda versão da integração o
    carregou, e um `undefined` virando chave faria a primeira reentrega
    colidir com qualquer outra. `PAYMENT_RECEIVED:pay_123` é estável e
    específico: a mesma cobrança não recebe o mesmo evento duas vezes por
    razões diferentes.
  */
  const idDoEvento = typeof id === 'string' ? id : `${event}:${payment.id}`;

  return {
    idDoEvento,
    tipo: event,
    idNoProvedor: payment.id,
    referenciaExterna:
      typeof payment.externalReference === 'string' ? payment.externalReference : undefined,
    estado: estadoDe(typeof payment.status === 'string' ? payment.status : undefined),
    // De volta para centavos inteiros na mesma borda em que saíram.
    valor: typeof payment.value === 'number' ? Math.round(payment.value * 100) : undefined,
  };
}
