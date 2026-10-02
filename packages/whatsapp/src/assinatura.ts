import { createHmac, timingSafeEqual } from 'node:crypto';

const PREFIXO = 'sha256=';

/**
 * Confere a assinatura que a Meta põe em `X-Hub-Signature-256`.
 *
 * **O corpo precisa ser o bruto, byte a byte.** Este é o erro que mais custa
 * tempo nessa integração: quem recebe o JSON já desserializado e o
 * reserializa para calcular o HMAC produz bytes diferentes — ordem de chave,
 * espaço, escape de unicode — e a assinatura nunca bate. O tipo do parâmetro
 * é `string | Buffer` justamente para não aceitar um objeto.
 *
 * Comparação em tempo constante: comparar hash com `===` vaza, pelo tempo de
 * resposta, quantos bytes iniciais coincidiram, e é assim que se descobre uma
 * assinatura válida por tentativa.
 */
export function assinaturaConfere({
  corpoBruto,
  cabecalho,
  appSecret,
}: {
  corpoBruto: string | Buffer;
  cabecalho: string | null | undefined;
  appSecret: string;
}): boolean {
  if (cabecalho === null || cabecalho === undefined || !cabecalho.startsWith(PREFIXO)) return false;

  const recebida = Buffer.from(cabecalho.slice(PREFIXO.length), 'hex');
  const esperada = createHmac('sha256', appSecret).update(corpoBruto).digest();

  // `timingSafeEqual` estoura quando os tamanhos diferem, e o estouro em si
  // já é o vazamento que a função existe para evitar.
  if (recebida.length !== esperada.length) return false;

  return timingSafeEqual(recebida, esperada);
}
