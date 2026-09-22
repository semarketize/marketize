import { defineConfig } from 'vitest/config';

/**
 * Sem happy-dom: aqui não há componente, só dado. O ambiente de node é mais
 * rápido e é o que estes testes precisam.
 */
export default defineConfig({
  test: { environment: 'node', globals: false },
});
