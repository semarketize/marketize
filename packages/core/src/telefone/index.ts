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
