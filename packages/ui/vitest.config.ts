import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * O `next/image` espera receber do import um objeto com `src`, `width` e
 * `height` — quem monta isso é o loader do Next, que não roda no Vitest. Sem
 * este plugin o import vira uma string e a largura sai `NaN`.
 *
 * As dimensões são lidas do cabeçalho IHDR do próprio PNG, não fixadas à mão:
 * assim o teste também cobre o cálculo de proporção do `Logotipo`, e um
 * arquivo trocado por outro de proporção diferente aparece no teste.
 */
function imagemEstatica(): Plugin {
  return {
    name: 'imagem-estatica',
    enforce: 'pre',
    load(id) {
      const caminho = id.split('?')[0];
      if (caminho === undefined || !caminho.endsWith('.png')) return null;

      const arquivo = readFileSync(caminho);
      // PNG: assinatura de 8 bytes, depois o IHDR com largura e altura em
      // big-endian a partir do byte 16.
      const width = arquivo.readUInt32BE(16);
      const height = arquivo.readUInt32BE(20);

      return `export default ${JSON.stringify({ src: caminho, width, height })};`;
    },
  };
}

export default defineConfig({
  plugins: [imagemEstatica()],
  test: {
    // happy-dom em vez de jsdom: mesma API para o que usamos aqui e cerca de
    // três vezes mais rápido. Suíte lenta é suíte que ninguém roda antes do
    // commit.
    environment: 'happy-dom',
    setupFiles: ['./test/preparo.ts'],
    globals: false,
  },
});
