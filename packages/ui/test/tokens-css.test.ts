/**
 * tokens.css é derivado de tokens.ts. Este teste é o que impede a
 * duplicação de virar divergência: se alguém editar o CSS à mão, ou mudar
 * uma cor no TypeScript e esquecer de regerar, o CI falha aqui.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { gerarCss } from '../scripts/gerar-css';

const CSS = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'tokens.css');

describe('tokens.css', () => {
  it('está sincronizado com tokens.ts', () => {
    const noDisco = readFileSync(CSS, 'utf8');

    expect(noDisco).toBe(gerarCss());
    // Se este teste falhar: pnpm --filter @marketize/ui gerar-css
  });

  it('expõe o azul de ação com o nome que o Tailwind vai usar', () => {
    // Guarda contra renomeação acidental: `bg-signal-600` está espalhado por
    // toda a interface, e um rename silencioso deixaria botões sem cor.
    expect(readFileSync(CSS, 'utf8')).toContain('--color-signal-600: #2727FA;');
  });
});
