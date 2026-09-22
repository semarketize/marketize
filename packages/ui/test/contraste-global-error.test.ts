import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { razaoDeContraste, contrasteArredondado, MINIMO } from '../src/contraste';
import { cor } from '../src/tokens';

/**
 * A tela `global-error.tsx` do cliente é a única do repositório que **não
 * pode** importar o design system: ela substitui o `<html>` quando o layout
 * raiz quebrou, e nesse momento o CSS com os tokens não carregou. As cores
 * dela estão chumbadas em linha.
 *
 * Cor chumbada é cor que ninguém revalida quando o token muda — e foi
 * exatamente isso que aconteceu ao escrever o arquivo: dois dos quatro valores
 * saíram errados de memória (`mist` e `muted`). Por isso este teste **lê o
 * arquivo** em vez de repetir os valores: repetir só provaria que a cópia do
 * teste é consistente com ela mesma.
 *
 * Mora em `packages/ui` porque é aqui que vivem a régua de contraste e os
 * tokens. A dependência aponta na direção certa: o teste do sistema vigia um
 * consumidor que declarou não poder usá-lo.
 */
// `process.cwd()` é a raiz do pacote quando o Vitest roda aqui — `import.meta.url`
// não serve porque o happy-dom troca o esquema da URL do módulo.
const ARQUIVO = resolve(process.cwd(), '../../apps/cliente/app/global-error.tsx');

const fonte = readFileSync(ARQUIVO, 'utf8');

/** Só o corpo do componente: o cabeçalho de documentação também cita hexes. */
const corpo = fonte.slice(fonte.indexOf('export default function'));

function hexesEm(texto: string): string[] {
  return [...new Set(texto.match(/#[0-9A-Fa-f]{6}/g) ?? [])].map((h) => h.toUpperCase());
}

/**
 * Todo valor que os tokens de cor emitem, em caixa alta.
 *
 * Sem filtro de tipo: `cor` é `as const`, então `Object.values` já devolve a
 * união dos literais — e um predicado `v is string` seria mais largo que o
 * parâmetro, que é o que o TypeScript recusa.
 */
const VALORES_DE_TOKEN = new Set(Object.values(cor).map((valor) => valor.toUpperCase()));

describe('global-error.tsx do cliente', () => {
  it('usa só cores que existem como token — nenhuma inventada', () => {
    const forasteiras = hexesEm(corpo).filter((hex) => !VALORES_DE_TOKEN.has(hex));

    expect(
      forasteiras,
      `Estes hexes não correspondem a nenhum token: ${forasteiras.join(', ')}`,
    ).toEqual([]);
  });

  /**
   * Os pares que de fato existem na tela, cada um contra a superfície onde o
   * elemento pousa. Validar só contra branco foi o que causou as duas falhas
   * de contraste já registradas no projeto.
   */
  const pares: [string, string, string][] = [
    ['título sobre o fundo da tela', cor.ink, cor.mist],
    ['parágrafo sobre o fundo da tela', cor.muted, cor.mist],
    ['rótulo do botão sobre o azul', cor.paper, cor.signal600],
    ['link sobre o fundo da tela', cor.signal600, cor.mist],
  ];

  it.each(pares)('%s tem contraste suficiente', (_nome, frente, fundo) => {
    expect(
      razaoDeContraste(frente, fundo),
      `${contrasteArredondado(frente, fundo)} < ${String(MINIMO.textoNormal)}`,
    ).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('o fundo do corpo e a cor do texto são os tokens de tela, não improviso', () => {
    expect(corpo).toContain(cor.mist);
    expect(corpo).toContain(cor.ink);
  });
});
