import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CURSOS } from '../src/catalogo';
import { aulasDoCurso } from '@marketize/core/dominio';

/**
 * Todo link `/aprender/{curso}/{aula}` escrito à mão nas telas precisa apontar
 * para um curso **publicado** e uma aula que existe.
 *
 * Esses links são texto solto dentro de JSX: nada no TypeScript os liga ao
 * catálogo, e eles quebram em silêncio toda vez que um slug muda. Já aconteceu
 * duas vezes nesta base — na renomeação de `verba-e-fee` para `verba-e-taxa`, e
 * num link que apontava para o curso `fundamentos` quando o slug é
 * `o-basico-do-dinheiro`.
 *
 * **O sintoma é pior que um 404 comum:** o link aparece no meio de uma frase
 * que promete uma aula de seis minutos, e leva a uma página de erro. Quem
 * clica conclui que o curso não existe, não que o link está errado.
 */
const RAIZ = resolve(process.cwd(), '../..');

const PUBLICADOS = new Map(
  CURSOS.filter((curso) => curso.estado === 'publicado').map((curso) => [
    curso.slug,
    new Set(aulasDoCurso(curso).map((item) => item.aula.slug)),
  ]),
);

const links = [...arquivosDe(resolve(RAIZ, 'apps/cliente/app'))].flatMap((arquivo) => {
  const fonte = readFileSync(arquivo, 'utf8');
  return [...fonte.matchAll(/["'`]\/aprender\/([a-z0-9-]+)\/([a-z0-9-]+)["'`]/g)].map((achado) => ({
    onde: relative(RAIZ, arquivo),
    curso: achado[1] ?? '',
    aula: achado[2] ?? '',
  }));
});

describe('links diretos para uma aula', () => {
  it('existem links para conferir — senão este teste não prova nada', () => {
    expect(links.length).toBeGreaterThan(0);
  });

  it.each(links.map((l) => [`${l.onde} → /aprender/${l.curso}/${l.aula}`, l] as const))(
    '%s aponta para curso publicado e aula existente',
    (_descricao, link) => {
      const aulas = PUBLICADOS.get(link.curso);
      expect(aulas, `curso "${link.curso}" não existe ou não está publicado`).toBeDefined();
      expect(aulas?.has(link.aula), `aula "${link.aula}" não existe em "${link.curso}"`).toBe(true);
    },
  );
});

/** Todos os `.tsx` abaixo de uma pasta, ignorando o build do Next. */
function arquivosDe(pasta: string): string[] {
  const achados: string[] = [];

  for (const nome of readdirSync(pasta)) {
    if (nome === '.next' || nome === 'node_modules') continue;

    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) achados.push(...arquivosDe(caminho));
    else if (nome.endsWith('.tsx')) achados.push(caminho);
  }

  return achados;
}
