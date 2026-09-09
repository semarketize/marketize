import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Subir e derrubar um Postgres leva mais que os 5s padrão.
    testTimeout: 60_000,
    hookTimeout: 120_000,
    // Um banco por arquivo em paralelo disputaria porta e memória sem ganho:
    // as suítes daqui são poucas e curtas.
    fileParallelism: false,
  },
});
