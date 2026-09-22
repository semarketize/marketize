import { describe, expect, it } from 'vitest';
import { CURSOS, PROGRESSO_DEMO } from '../src/catalogo';
import { cursosPublicados } from '../src/cursos';
import { aulasDoCurso } from '../src/cursos-puros';

/**
 * As invariantes que as telas assumem sem verificar.
 *
 * Um fixture escrito à mão com dezenas de aulas encadeadas é onde um slug
 * duplicado vira um 404 intermitente que ninguém reproduz, e onde um curso
 * publicado sem banner vira uma faixa cinza no topo da tela mais importante.
 * Nenhum desses erros quebra o TypeScript: são dados válidos que significam a
 * coisa errada.
 *
 * Quatro asserções é o que impede o andaime de virar fonte de bug de tela.
 */
describe('catálogo de cursos', () => {
  it('nenhum slug de curso se repete — é o que a rota resolve', () => {
    const slugs = CURSOS.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  /**
   * Único **dentro do curso**, não globalmente: é essa a restrição que
   * `/aprender/{curso}/{aula}` assume. Dois cursos podem ter uma aula chamada
   * "introducao" sem nenhum problema.
   */
  it.each(CURSOS.map((c) => [c.slug, c] as const))(
    '%s: nenhum slug de aula se repete dentro do curso',
    (_slug, curso) => {
      const slugs = aulasDoCurso(curso).map((item) => item.aula.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    },
  );

  it.each(CURSOS.map((c) => [c.slug, c] as const))('%s: nenhum id se repete', (_slug, curso) => {
    const ids = aulasDoCurso(curso).map((item) => item.aula.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('nenhum módulo está vazio', () => {
    const vazios = CURSOS.flatMap((c) =>
      c.modulos.filter((m) => m.aulas.length === 0).map((m) => `${c.slug} → ${m.titulo}`),
    );
    expect(vazios).toEqual([]);
  });

  /**
   * O que um curso precisa ter para ir ao ar. É a mesma lista que a tela de
   * publicação do gestor mostra como requisitos — se divergirem, o gestor
   * deixaria publicar algo que a tela do cliente não consegue desenhar.
   */
  it.each(cursosPublicados().map((c) => [c.slug, c] as const))(
    '%s: publicado, então tem banner, capa, descrição e data',
    (_slug, curso) => {
      expect(curso.banner).not.toBe('');
      expect(curso.capa).not.toBe('');
      expect(curso.descricao.length).toBeGreaterThan(20);
      expect(curso.publicadoEm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(curso.modulos.length).toBeGreaterThan(0);
    },
  );

  it('toda aula tem duração positiva — a página do curso soma', () => {
    const semDuracao = CURSOS.flatMap((c) =>
      aulasDoCurso(c)
        .filter((item) => item.aula.duracaoEmMinutos <= 0)
        .map((item) => `${c.slug} → ${item.aula.slug}`),
    );
    expect(semDuracao).toEqual([]);
  });

  /**
   * O progresso aponta para aulas que existem. Um id órfão aqui faria
   * `retomar()` cair no degrau errado e o herói mostrar "Comece por aqui"
   * para quem já assistiu metade do curso.
   */
  it('todo id do progresso de demonstração resolve para uma aula real', () => {
    const existentes = new Set(CURSOS.flatMap((c) => aulasDoCurso(c).map((i) => i.aula.id)));
    const orfaos = PROGRESSO_DEMO.aulasConcluidas.filter((id) => !existentes.has(id));

    expect(orfaos).toEqual([]);
    if (PROGRESSO_DEMO.ultimaAula !== undefined) {
      expect(existentes.has(PROGRESSO_DEMO.ultimaAula)).toBe(true);
    }
  });

  /**
   * Existir um rascunho não é detalhe de conteúdo: sem ele, a tela do gestor
   * nunca é vista no estado que mais importa, e o teste de vazamento não teria
   * o que provar.
   */
  it('existe pelo menos um curso em rascunho, para o gestor ter o que mostrar', () => {
    expect(CURSOS.some((c) => c.estado === 'rascunho')).toBe(true);
  });

  it('o rascunho não vaza pelas portas de entrada', () => {
    expect(cursosPublicados().every((c) => c.estado === 'publicado')).toBe(true);
  });
});
