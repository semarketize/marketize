/**
 * "Contraste é calculado por código, nunca estimado" — invariante do
 * projeto (CLAUDE.md).
 *
 * Esta suíte faz duas coisas distintas:
 *
 *   1. Verifica que cada token cumpre o piso da WCAG no uso a que se
 *      destina. É o teste que impede alguém de clarear um cinza "só um
 *      pouquinho" e reprovar um campo de formulário sem perceber.
 *
 *   2. Confere os números escritos em docs/design-system.md. A tabela de lá
 *      afirma 19,80:1, 4,83:1, 3,18:1. Ou os números batem, ou a
 *      documentação está mentindo — e documentação de acessibilidade que
 *      mente é pior que documentação nenhuma.
 */
import { describe, expect, it } from 'vitest';
import { cor } from '../src/tokens.js';
import { contrasteArredondado, MINIMO, razaoDeContraste } from '../src/contraste.js';

describe('a documentação diz a verdade', () => {
  // Exatamente os valores da tabela de docs/design-system.md §1.1 e §1.2.
  const documentado: ReadonlyArray<[string, string, string, number]> = [
    ['ink sobre paper', cor.ink, cor.paper, 19.8],
    ['mist sobre paper', cor.mist, cor.paper, 1.07],
    ['line sobre paper', cor.line, cor.paper, 1.2],
    ['line-strong sobre paper', cor.lineStrong, cor.paper, 3.82],
    ['muted sobre paper', cor.muted, cor.paper, 4.83],
    ['branco sobre signal-500', cor.paper, cor.signal500, 5.62],
    ['branco sobre signal-600', cor.paper, cor.signal600, 7.62],
    ['branco sobre signal-700', cor.paper, cor.signal700, 9.92],
    ['branco sobre signal-800', cor.paper, cor.signal800, 12.58],
    ['signal-200 sobre paper', cor.signal200, cor.paper, 1.69],
  ];

  it.each(documentado)('%s bate com o documentado', (_nome, frente, fundo, esperado) => {
    expect(contrasteArredondado(frente, fundo)).toBeCloseTo(esperado, 2);
  });
});

describe('texto cumpre a 1.4.3 nível AA', () => {
  it('ink sobre paper', () => {
    expect(razaoDeContraste(cor.ink, cor.paper)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('ink sobre mist — o fundo do app, não só o branco', () => {
    expect(razaoDeContraste(cor.ink, cor.mist)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('muted sobre paper', () => {
    expect(razaoDeContraste(cor.muted, cor.paper)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('muted sobre mist', () => {
    expect(razaoDeContraste(cor.muted, cor.mist)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('link em signal-600 sobre paper', () => {
    expect(razaoDeContraste(cor.signal600, cor.paper)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('link em signal-600 sobre signal-50, a superfície de conteúdo de IA', () => {
    expect(razaoDeContraste(cor.signal600, cor.signal50)).toBeGreaterThanOrEqual(
      MINIMO.textoNormal,
    );
  });

  it('texto do botão primário, em todos os estados', () => {
    for (const fundo of [cor.signal500, cor.signal600, cor.signal700, cor.signal800]) {
      expect(razaoDeContraste(cor.paper, fundo)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
    }
  });

  it('texto dos estados sobre paper — pendente, aprovado, rejeitado', () => {
    for (const estado of [cor.pendente, cor.aprovado, cor.rejeitado]) {
      expect(razaoDeContraste(estado, cor.paper)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
    }
  });

  it('texto claro sobre a moldura do painel gestor', () => {
    expect(razaoDeContraste(cor.paper, cor.shellDark)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });
});

describe('limite de controle cumpre a 1.4.11', () => {
  it('line-strong sobre paper', () => {
    expect(razaoDeContraste(cor.lineStrong, cor.paper)).toBeGreaterThanOrEqual(MINIMO.componente);
  });

  it('line-strong sobre mist', () => {
    expect(razaoDeContraste(cor.lineStrong, cor.mist)).toBeGreaterThanOrEqual(MINIMO.componente);
  });

  it('line-strong sobre signal-50 — o limite em superfície tingida continua sendo line-strong', () => {
    expect(razaoDeContraste(cor.lineStrong, cor.signal50)).toBeGreaterThanOrEqual(
      MINIMO.componente,
    );
  });

  it('line-strong sobre signal-100, o hover de item selecionado', () => {
    // A superfície mais escura onde um controle pousa. É ela que define o
    // valor do token: passar só sobre branco foi o que deixou o problema
    // original escapar.
    expect(razaoDeContraste(cor.lineStrong, cor.signal100)).toBeGreaterThanOrEqual(
      MINIMO.componente,
    );
  });

  it('anel de foco sobre paper e sobre mist', () => {
    expect(razaoDeContraste(cor.signal600, cor.paper)).toBeGreaterThanOrEqual(MINIMO.componente);
    expect(razaoDeContraste(cor.signal600, cor.mist)).toBeGreaterThanOrEqual(MINIMO.componente);
  });
});

describe('as bordas decorativas continuam decorativas', () => {
  // Estas reprovam a 1.4.11 de propósito, e o teste guarda a intenção: se
  // alguém usar `line` como borda de input, o design system já disse que
  // não pode — mas nada impediria. Este teste documenta que o valor baixo é
  // escolha, não descuido.
  it('line não alcança 3:1 e por isso só serve como divisor', () => {
    expect(razaoDeContraste(cor.line, cor.paper)).toBeLessThan(MINIMO.componente);
  });

  it('signal-200 não alcança 3:1 e por isso só serve como borda decorativa', () => {
    expect(razaoDeContraste(cor.signal200, cor.paper)).toBeLessThan(MINIMO.componente);
  });
});
