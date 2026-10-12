/**
 * O número em E.164, com `+`.
 *
 * A Meta entrega `wa_id` sem o `+` (`5531999998888`), e a coluna
 * `users.telefone` exige o `+` por `check`. Normalizar na borda é mais barato
 * que aceitar as duas grafias e descobrir, meses depois, que o mesmo número
 * virou dois registros.
 */
export function paraE164(waId: string): string {
  const digitos = waId.replace(/\D/g, '');
  if (digitos === '' || digitos.startsWith('0')) {
    throw new Error(`wa_id não parece um número em E.164: ${waId}`);
  }
  return `+${digitos}`;
}

/**
 * O número que a pessoa **digitou no site**, em E.164.
 *
 * Não é o `paraE164`: aquele recebe o `wa_id` da Meta, que já vem com o
 * código do país. Quem digita no site escreve "(31) 99999-8888", e passar
 * isso pelo `paraE164` dava `+31999998888` — um número da Holanda. Sem código
 * do país, o número é do Brasil: é o público do produto inteiro.
 */
export function telefoneDigitado(texto: string): string {
  const digitos = texto.replace(/\D/g, '').replace(/^0+/, '');

  // DDD + 8 ou 9 dígitos: número nacional, sem o 55.
  if (digitos.length === 10 || digitos.length === 11) return `+55${digitos}`;
  // Com o código do país: o 55 e outros, até o máximo do E.164.
  if (digitos.length >= 12 && digitos.length <= 15) return `+${digitos}`;

  throw new Error('O número precisa do DDD.');
}

export { grafiasDoNumero } from '@marketize/core/telefone';
