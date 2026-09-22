/**
 * Formatação de valores que os dois apps precisam mostrar igual.
 *
 * Mora no design system pelo mesmo motivo que `cn` e `iniciaisDe`: não é
 * componente, mas é decisão de interface, e duplicá-la em dois apps é como as
 * duas telas começam a dizer a mesma coisa de jeitos diferentes.
 *
 * Contra-argumento honesto: formatar duração é domínio, não design. A
 * alternativa, porém, é repetir cinco linhas em dois apps ou criar um pacote
 * para uma função — e as duas são piores.
 */

/**
 * Minutos para o rótulo que a pessoa lê: `"12 min"`, `"1 h 48 min"`, `"2 h"`.
 *
 * A hora aparece só quando existe, e o minuto some quando é zero. "1 h 0 min"
 * é o tipo de detalhe que denuncia formatação automática e faz a interface
 * parecer descuidada num lugar onde ninguém esperava.
 */
export function formatarDuracao(minutos: number): string {
  if (minutos <= 0) return '0 min';

  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;

  if (horas === 0) return `${String(resto)} min`;
  if (resto === 0) return `${String(horas)} h`;
  return `${String(horas)} h ${String(resto)} min`;
}
