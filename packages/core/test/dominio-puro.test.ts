import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * O domínio não importa valor nenhum — só tipos.
 *
 * É a regra que permite um componente `'use client'` importar daqui sem
 * arrastar dado para o navegador. Em ESM, importar uma função de um módulo
 * traz o módulo inteiro: bastaria um seletor passar a ler um dado para o dado
 * viajar junto, em todo bundle que tocasse o domínio.
 *
 * **Esse defeito é invisível na tela.** A página renderiza certo, os testes de
 * componente passam, e o conteúdo vaza no JavaScript servido. Só um teste
 * estrutural pega.
 *
 * Veio de `packages/fixtures/test/sem-vazamento.test.ts`, onde vigiava um
 * arquivo só. Aqui vigia a pasta — a próxima função que alguém acrescentar
 * nasce coberta.
 */
const DOMINIO = resolve(import.meta.dirname, '..', 'src', 'dominio');

const arquivos = readdirSync(DOMINIO).filter((nome) => nome.endsWith('.ts'));

describe('o domínio é puro', () => {
  it('tem arquivos para conferir — senão este teste não prova nada', () => {
    expect(arquivos.length).toBeGreaterThan(0);
  });

  it.each(arquivos)('%s importa só tipos', (nome) => {
    const fonte = readFileSync(join(DOMINIO, nome), 'utf8');

    const comValor = [...fonte.matchAll(/^import\s+(type\s+)?.*?from\s+'([^']+)'/gm)]
      .filter(([, ehTipo]) => ehTipo === undefined)
      .map(([linha]) => linha.trim());

    expect(comValor, `${nome} precisa importar só tipos`).toEqual([]);
  });

  it('nenhum arquivo do domínio alcança as fixtures', () => {
    for (const nome of arquivos) {
      expect(readFileSync(join(DOMINIO, nome), 'utf8')).not.toContain('@marketize/fixtures');
    }
  });
});

/**
 * `Agente` existe em dois lugares, e é de propósito: `packages/ui` não depende
 * do domínio, porque design system que conhece domínio deixa de ser design
 * system. O preço é que os dois podem divergir em silêncio — um agente novo
 * acrescentado num lado e esquecido no outro —, e quem paga é a tela, que para
 * de compilar numa linha que não explica a causa.
 *
 * Este teste é o import que não existe.
 */
describe('Agente, declarado duas vezes de propósito', () => {
  it('os literais do domínio e do design system são os mesmos', () => {
    const doDominio = extrairLiterais(
      resolve(DOMINIO, 'tipos.ts'),
      /export type Agente = ([^;]+);/,
    );
    const doDesignSystem = extrairLiterais(
      resolve(DOMINIO, '../../../ui/src/componentes/BlocoDoAgente.tsx'),
      /export type Agente = ([^;]+);/,
    );

    expect(doDominio.length, 'não achei os literais no domínio').toBeGreaterThan(0);
    expect(doDesignSystem).toEqual(doDominio);
  });
});

function extrairLiterais(arquivo: string, padrao: RegExp): string[] {
  const corpo = padrao.exec(readFileSync(arquivo, 'utf8'))?.[1] ?? '';
  return [...corpo.matchAll(/'([^']+)'/g)].map((m) => m[1] ?? '').sort();
}
