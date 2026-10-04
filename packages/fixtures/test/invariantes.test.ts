import { describe, expect, it } from 'vitest';
import { CURSOS, PROGRESSO_DEMO } from '../src/catalogo';
import { cursosPublicados } from '../src/cursos';
import { aulasDoCurso } from '@marketize/core/dominio';
import { CAMPANHAS, CICLO_DEMO, METRICAS_POR_PERIODO } from '../src/dados';
import { COBRANCAS, PLANO_DE_MIDIA } from '../src/planos';
import { faixaDe } from '@marketize/core/taxa';
import { valorEmReais } from '@marketize/core/dominio';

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

/**
 * As métricas por período contam uma história, e histórias se contradizem.
 *
 * Nenhum destes erros quebra o TypeScript — são todos `number` válidos que
 * significam algo impossível. E o efeito na tela é pior que um erro: a
 * frequência aparece como 0,4 (cada pessoa viu menos de uma vez), o CTR passa
 * de 100%, e o diagnóstico que deriva desses números afirma com confiança uma
 * causa que não existe.
 *
 * O funil é estrito em cada elo: quem clicou viu, quem viu recebeu impressão,
 * e uma impressão foi entregue a alguém.
 */
describe('métricas por período', () => {
  const entradas = Object.entries(METRICAS_POR_PERIODO).flatMap(([periodo, porCampanha]) =>
    Object.entries(porCampanha).map(([id, m]) => [`${periodo}/${id}`, m] as const),
  );

  it.each(entradas)('%s: o funil não se inverte', (_onde, m) => {
    expect(m.impressoes, 'impressão não pode ser menor que alcance').toBeGreaterThanOrEqual(
      m.alcance,
    );
    expect(m.cliques, 'clique não pode ser maior que impressão').toBeLessThanOrEqual(m.impressoes);
    expect(m.resultados, 'resultado não pode ser maior que clique').toBeLessThanOrEqual(m.cliques);
  });

  /**
   * Gasto e resultado andam juntos: gasto com zero resultado é possível (a
   * campanha rodou e não converteu), mas resultado sem gasto nenhum não é —
   * significaria entrega de graça.
   */
  it.each(entradas)('%s: resultado sem gasto não existe', (_onde, m) => {
    if (m.resultados > 0) expect(valorEmReais(m.gasto)).toBeGreaterThan(0);
  });

  /**
   * O custo por resultado é o que a tela mostra em destaque, e o fixture o
   * guarda pronto em vez de derivar. Se alguém ajustar gasto ou resultado sem
   * refazer a divisão, a tela passa a exibir um número que não bate com os
   * dois ao lado dele — e esse é o defeito que ninguém percebe olhando.
   *
   * Um centavo de folga porque o fixture arredonda.
   */
  it.each(entradas)('%s: o custo por resultado bate com gasto ÷ resultados', (_onde, m) => {
    if (m.resultados === 0) return;
    expect(valorEmReais(m.custoPorResultado)).toBeCloseTo(valorEmReais(m.gasto) / m.resultados, 1);
  });
});

/**
 * A conta demo precisa contar **uma** história.
 *
 * O ciclo diz R$ 1.700 declarados e R$ 510 pagos; as campanhas dizem as
 * verbas; o plano de mídia diz de onde as duas primeiras vieram. Os três são
 * escritos à mão em arquivos diferentes, e nada no TypeScript impede alguém
 * de mexer num só.
 *
 * O sintoma seria uma tela afirmando que o cliente pagou 30% sobre um valor
 * que outra tela diz ser outro — numa tela de dinheiro, é o defeito que custa
 * a confiança inteira.
 */
describe('a linha do tempo da conta demo', () => {
  const declaradas = CAMPANHAS.filter((c) => c.estado === 'ativa' || c.estado === 'pausada');

  it('o acumulado do ciclo é a soma das campanhas que saíram do papel', () => {
    const soma = declaradas.reduce(
      (total, c) => total + Math.round(valorEmReais(c.verba) * 100),
      0,
    );
    expect(soma).toBe(CICLO_DEMO.acumuladoTaxavel);
  });

  /**
   * Campanha em revisão não entra. É a regra do ADR-0009 que resolve o Risco 2
   * do ADR-0006: campanha auto-criada não fatura até o cliente confirmar a
   * verba. Se alguém somá-la aqui, o acumulado sobe sem cobrança
   * correspondente e o ciclo passa a mentir.
   */
  it('campanha em revisão fica de fora do acumulado', () => {
    const emRevisao = CAMPANHAS.filter((c) => c.estado === 'em_revisao');
    expect(emRevisao.length).toBeGreaterThan(0);

    const comTodas = CAMPANHAS.reduce(
      (total, c) => total + Math.round(valorEmReais(c.verba) * 100),
      0,
    );
    expect(comTodas).toBeGreaterThan(CICLO_DEMO.acumuladoTaxavel);
  });

  it('a taxa já paga bate com a faixa do acumulado', () => {
    const faixa = faixaDe(CICLO_DEMO.acumuladoTaxavel + CICLO_DEMO.saldoConsumido);
    expect(faixa).toBeDefined();
    expect(Math.round((CICLO_DEMO.acumuladoTaxavel * (faixa ?? 0)) / 10_000)).toBe(
      CICLO_DEMO.jaPago,
    );
  });

  /**
   * O plano é a origem das duas primeiras campanhas, então os nomes e as
   * verbas precisam ser os mesmos. Divergindo, quem navega do plano para o
   * gerenciador vê a mesma campanha com dois orçamentos.
   */
  it('as campanhas do plano existem com a mesma verba no gerenciador', () => {
    for (const doPlano of PLANO_DE_MIDIA.campanhas) {
      const real = CAMPANHAS.find((c) => c.nome === doPlano.nome);
      expect(real, `"${doPlano.nome}" não existe em CAMPANHAS`).toBeDefined();
      expect(real?.verba).toBe(doPlano.verba);
    }
  });

  it('a competência do ciclo é a mesma da cobrança mais recente', () => {
    expect(COBRANCAS[0]?.competencia).toBe(CICLO_DEMO.competencia);

    /*
      Espaço normalizado antes de comparar: `Intl` põe um espaço
      **não-separável** entre "R$" e o número, e os fixtures foram escritos com
      espaço comum. Os dois renderizam igual e não são a mesma string — o tipo
      de diferença que produz um "expected 'R$ 510,00' to be 'R$ 510,00'" e
      faz alguém perder meia hora.
    */
    const semNbsp = (v: string) => v.replace(/\u00A0/g, ' ');

    expect(semNbsp(COBRANCAS[0]?.fee ?? '')).toBe(
      semNbsp(
        (CICLO_DEMO.jaPago / 100).toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL',
          minimumFractionDigits: 2,
        }),
      ),
    );
  });
});
