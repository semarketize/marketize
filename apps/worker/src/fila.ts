/**
 * Uma fila por número: as mensagens da mesma pessoa são atendidas uma de cada
 * vez, na ordem em que chegaram.
 *
 * Sem isto, "oi" e "quero anunciar" mandados em seguida virariam duas chamadas
 * ao modelo em paralelo — as respostas chegariam fora de ordem, e a segunda
 * não veria a primeira no histórico. Pessoas diferentes continuam em paralelo.
 *
 * **Na memória do processo, e isso é suficiente aqui.** O worker roda como um
 * processo só na Hostinger. Com mais de uma instância, duas mensagens do mesmo
 * número podem cair em processos diferentes; a idempotência do webhook segura
 * a repetição, mas não a ordem. É o mesmo limite do Risco 4 do ADR-0015.
 */
export function filaPorChave() {
  const caudas = new Map<string, Promise<void>>();

  return function enfileirar(chave: string, tarefa: () => Promise<void>): Promise<void> {
    const anterior = caudas.get(chave) ?? Promise.resolve();

    // A falha de uma tarefa não pode travar as seguintes da mesma pessoa, nem
    // virar 500 para a Meta — o atendimento já foi aceito. Vira log.
    const atual = anterior.then(tarefa).catch((erro: unknown) => {
      console.error('[worker] o atendimento falhou', erro);
    });

    caudas.set(chave, atual);
    void atual.finally(() => {
      if (caudas.get(chave) === atual) caudas.delete(chave);
    });

    return atual;
  };
}
