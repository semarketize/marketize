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

// `telefoneDigitado` mora no `@marketize/core`, ao lado do `grafiasDoNumero`:
// é regra sobre número brasileiro, não sobre o protocolo da Meta.
export { grafiasDoNumero, telefoneDigitado } from '@marketize/core/telefone';
