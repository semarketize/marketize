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

/**
 * As grafias possíveis do mesmo celular brasileiro: com e sem o 9 na frente.
 *
 * O WhatsApp guarda muitos celulares antigos **sem** o nono dígito — o
 * `wa_id` de quem fala com o agente pode chegar como `+553199998888` —,
 * enquanto a pessoa digita com ele. Procurar só a grafia digitada faria quem
 * já é cliente "não ter conta". Fixo e número de fora têm uma grafia só.
 */
export function grafiasDoNumero(e164: string): string[] {
  const nacional = /^\+55(\d{2})(\d+)$/.exec(e164);
  if (nacional === null) return [e164];
  const [, ddd, numero] = nacional as unknown as [string, string, string];

  if (numero.length === 9 && numero.startsWith('9')) return [e164, `+55${ddd}${numero.slice(1)}`];
  // Celular de oito dígitos começa de 6 a 9; fixo, de 2 a 5.
  if (numero.length === 8 && /^[6-9]/.test(numero)) return [e164, `+55${ddd}9${numero}`];
  return [e164];
}
