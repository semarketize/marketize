import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * O catálogo com rascunhos não pode chegar ao navegador do cliente.
 *
 * O ADR-0002 diz que o bundle do cliente nunca contém dado administrativo, e
 * `CURSOS` inclui cursos que ainda não foram ao ar — texto inteiro de aula,
 * título, descrição. Em ESM, importar uma função de um módulo traz o módulo:
 * basta um componente `'use client'` importar `progressoDoCurso` de `cursos.ts`
 * para o catálogo viajar junto.
 *
 * **Esse defeito é invisível na tela.** A página renderiza certo, os testes de
 * componente passam, e o conteúdo vaza no JavaScript servido. Só um teste
 * estrutural pega.
 */
const RAIZ = resolve(process.cwd(), '../..');

function ler(caminho: string): string {
  return readFileSync(resolve(RAIZ, caminho), 'utf8');
}

describe('fronteira entre o catálogo e o cliente', () => {
  /**
   * A regra estrutural: o módulo dos seletores puros não pode importar dado.
   * Se alguém mover uma função de volta para lá "porque fica mais organizado",
   * é aqui que aparece.
   */
  it('cursos-puros.ts não importa dado nenhum — só tipos', () => {
    const fonte = ler('packages/fixtures/src/cursos-puros.ts');

    const imports = [...fonte.matchAll(/^import\s+(type\s+)?.*?from\s+'([^']+)'/gm)];
    const comValor = imports.filter(([, ehTipo]) => ehTipo === undefined);

    expect(
      comValor.map(([linha]) => linha),
      'cursos-puros.ts precisa importar só tipos',
    ).toEqual([]);
    expect(fonte).not.toContain("from './dados'");
  });

  it('cursos.ts é o único que toca o catálogo cru', () => {
    expect(ler('packages/fixtures/src/cursos.ts')).toContain("import { CURSOS } from './catalogo'");
  });

  /**
   * A regra que o teste estrutural anterior **não** pegava, e que só apareceu
   * ao medir o JavaScript de verdade que o servidor entrega.
   *
   * O índice é um barril: em desenvolvimento não há tree-shaking, então
   * importar qualquer coisa dele traz o módulo inteiro. Enquanto o catálogo
   * era alcançável a partir daqui, `Menu.tsx` — que importa `CONTA_DEMO` — bastava
   * para o texto de um curso em rascunho aparecer em
   * `chunks/app/(app)/layout.js`.
   *
   * Tipos podem sair do índice à vontade: `import type` é apagado na
   * compilação. O que não pode é um caminho de **valor**.
   */
  it('o índice não alcança o catálogo por nenhum caminho de valor', () => {
    const fonte = ler('packages/fixtures/src/index.ts');

    const importaValor = [...fonte.matchAll(/^export\s+(?!type\s)\{[^}]*\}\s+from\s+'([^']+)'/gms)].map(
      ([, modulo]) => modulo,
    );

    expect(importaValor).not.toContain('./catalogo');
    expect(importaValor).not.toContain('./cursos');
    expect(fonte).not.toMatch(/^\s*CURSOS,/m);
    expect(fonte).not.toMatch(/^\s*PROGRESSO_DEMO,/m);
  });

  it('dados.ts não contém mais o catálogo — é o módulo que todo cliente puxa', () => {
    const fonte = ler('packages/fixtures/src/dados.ts');

    expect(fonte).not.toContain('export const CURSOS');
    expect(fonte).not.toContain('export const PROGRESSO_DEMO');
  });

  /**
   * A verificação que importa de verdade: varre o app cliente inteiro e
   * confirma que nenhum arquivo `'use client'` importa o catálogo nem as
   * portas de entrada.
   *
   * As páginas são componentes de servidor: elas chamam `cursoPublicado()` e
   * passam para baixo só o que é publicado. Os componentes de cliente recebem
   * o curso por prop e derivam o resto com os seletores puros.
   */
  it('nenhum componente cliente do app importa o catálogo', () => {
    const proibidos = [/\bCURSOS\b/, /\bcursosPublicados\b/, /\bcursoPublicado\b/, /\bretomar\b/];
    const culpados: string[] = [];

    for (const arquivo of tsxDe(resolve(RAIZ, 'apps/cliente/app'))) {
      const fonte = readFileSync(arquivo, 'utf8');
      if (!fonte.startsWith("'use client'")) continue;

      const linhasDeImport = fonte
        .split('\n')
        .filter((linha) => linha.includes('@marketize/fixtures') || linha.includes("'./cursos"));

      for (const linha of linhasDeImport) {
        if (proibidos.some((padrao) => padrao.test(linha))) {
          culpados.push(`${relative(RAIZ, arquivo)}: ${linha.trim()}`);
        }
      }
    }

    expect(culpados, 'componente cliente importando o catálogo com rascunhos').toEqual([]);
  });
});

/** Todos os `.tsx` abaixo de uma pasta, ignorando o build do Next. */
function tsxDe(pasta: string): string[] {
  const achados: string[] = [];

  for (const nome of readdirSync(pasta)) {
    if (nome === '.next' || nome === 'node_modules') continue;

    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) achados.push(...tsxDe(caminho));
    else if (nome.endsWith('.tsx')) achados.push(caminho);
  }

  return achados;
}
