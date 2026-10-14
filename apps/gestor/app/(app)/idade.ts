/**
 * A idade de um item da fila, em texto curto.
 *
 * **Módulo próprio, sem `'use client'` e sem `server-only`**, porque os dois
 * lados precisam dela: a página é componente de servidor e desenha o cabeçalho
 * ("mais antiga há 5h"), e o cartão é de cliente e desenha a linha de cada
 * item. Exportá-la do cartão parecia bastar e **não basta** — o Next recusa
 * chamar função de módulo de cliente a partir do servidor, e o erro só aparece
 * em tempo de execução, nunca no `tsc`.
 *
 * Duplicar nos dois seria a alternativa, e é pior: a tela diria "há 1d" num
 * lugar e "há 24h" no outro no dia em que alguém mexesse em uma das cópias.
 */
export function idadeLegivel(horas: number): string {
  if (horas < 24) return `${String(horas)}h`;
  return `${String(Math.floor(horas / 24))}d`;
}
