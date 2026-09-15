import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

// Sem isto, cada teste renderiza em cima do anterior e uma busca por rótulo
// encontra dois elementos — falha confusa, longe da causa.
afterEach(cleanup);

/**
 * O happy-dom não traz `ResizeObserver`, que o `Carrossel` usa para saber se
 * ainda há conteúdo para rolar. Todo navegador que suportamos tem a API — a
 * ausência é do ambiente de teste, não do alvo, então o lugar de remendar é
 * aqui e não dentro do componente.
 *
 * O dublê nunca dispara: em happy-dom todo elemento mede zero, então medir de
 * verdade só produziria números falsos. Os testes do carrossel verificam o
 * contrato de acessibilidade, e a rolagem real fica para a verificação em
 * navegador.
 */
if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver;
}
