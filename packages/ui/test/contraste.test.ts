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
import { cor, midia } from '../src/tokens';
import { contrasteArredondado, MINIMO, razaoDeContraste } from '../src/contraste';

/**
 * Mistura `frente` sobre `fundo` na opacidade dada.
 *
 * `text-paper/60` não é uma cor: é branco a 60% sobre o que estiver atrás.
 * Testar o branco puro nesse caso mediria uma cor que ninguém vê. A moldura
 * do gestor usa opacidade em quase tudo, então sem isto ela ficaria fora da
 * verificação inteira.
 */
function mistura(frente: string, fundo: string, alfa: number): string {
  const canalDe = (hex: string, i: number) =>
    Number.parseInt(hex.replace('#', '').slice(i, i + 2), 16);
  const canal = (i: number) =>
    Math.round(canalDe(frente, i) * alfa + canalDe(fundo, i) * (1 - alfa));
  return `#${[0, 2, 4].map((i) => canal(i).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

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

describe('a moldura escura do gestor', () => {
  // §6 — a moldura é marcação de contexto permanente, não um tema. Ela usa
  // opacidade em quase tudo, e é aí que o contraste some sem ninguém notar.
  it('item de menu inativo, em paper/80', () => {
    const texto = mistura(cor.paper, cor.shellDark, 0.8);

    expect(razaoDeContraste(texto, cor.shellDark)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('texto de apoio na entrada do gestor, em paper/70', () => {
    const texto = mistura(cor.paper, cor.shellDark, 0.7);

    expect(razaoDeContraste(texto, cor.shellDark)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('título de grupo do menu, em paper/60 e 12px — o mais apertado da moldura', () => {
    const texto = mistura(cor.paper, cor.shellDark, 0.6);

    expect(razaoDeContraste(texto, cor.shellDark)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('a pílula "Gestor", texto branco sobre paper/15', () => {
    const fundo = mistura(cor.paper, cor.shellDark, 0.15);

    expect(razaoDeContraste(cor.paper, fundo)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  it('o estado do KillSwitch é legível — é o controle que se lê sob pressão', () => {
    expect(razaoDeContraste(cor.paper, cor.shellDark)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });
});

describe('as margens apertadas, registradas', () => {
  // Não são falhas: passam. Mas passam por pouco, e é assim que o problema
  // do line-strong nasceu — um valor que cumpria o mínimo contra um fundo só.
  // Estes testes existem para que uma mudança de cor que consuma a folga
  // restante quebre o CI em vez de passar despercebida.
  it('muted sobre mist tem 4,51:1 — folga de 0,01 sobre a AA', () => {
    expect(contrasteArredondado(cor.muted, cor.mist)).toBe(4.51);
  });

  it('line-strong sobre signal-100 tem 3,02:1 — folga de 0,02 sobre a 1.4.11', () => {
    expect(contrasteArredondado(cor.lineStrong, cor.signal100)).toBe(3.02);
  });
});

describe('os selos de estado passam em toda superfície onde pousam', () => {
  // §1.3 — o selo aparece em card (`paper`), no fundo do app (`mist`) e dentro
  // de bloco de atribuição de IA (`signal-50`). Testar só contra branco foi
  // exatamente o método que reprovou o `line-strong`; aqui as três entram.
  const superficies: ReadonlyArray<[string, string]> = [
    ['paper', cor.paper],
    ['mist', cor.mist],
    ['signal-50', cor.signal50],
  ];

  it.each(superficies)('pendente, aprovado e rejeitado sobre %s', (_nome, fundo) => {
    for (const estado of [cor.pendente, cor.aprovado, cor.rejeitado]) {
      expect(razaoDeContraste(estado, fundo)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
    }
  });

  it.each(superficies)('automático, que é signal-600, sobre %s', (_nome, fundo) => {
    expect(razaoDeContraste(cor.signal600, fundo)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });
});

describe('a camada visual nova — §1.9 a §1.11', () => {
  it('as iniciais do avatar, signal-800 sobre signal-100', () => {
    expect(razaoDeContraste(cor.signal800, cor.signal100)).toBeGreaterThanOrEqual(
      MINIMO.textoNormal,
    );
  });

  it('o chip de filtro ativo, texto e contagem sobre signal-100', () => {
    for (const frente of [cor.signal800, cor.signal700]) {
      expect(razaoDeContraste(frente, cor.signal100)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
    }
  });

  it('o texto da área de soltar, muted sobre mist', () => {
    expect(razaoDeContraste(cor.muted, cor.mist)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  /**
   * O marcador de mídia é objeto gráfico, não texto: o piso é 3:1 da 1.4.11.
   * Ele é `aria-hidden`, então a rigor seria isento — mas um marcador que não
   * se vê não marca nada, e a caixa vazia viraria um retângulo mudo.
   */
  it('o marcador da miniatura vazia, line-strong sobre a superfície de espera', () => {
    expect(razaoDeContraste(cor.lineStrong, midia.superficieDeEspera)).toBeGreaterThanOrEqual(
      MINIMO.componente,
    );
  });

  /**
   * A superfície de espera não pode ser o fundo do app.
   *
   * Foi o defeito que a revisão da vitrine pegou: com `mist`, a caixa da
   * miniatura sumia em toda tela que não fosse um card branco — existia no
   * DOM, reservava o espaço certo, e não se via. Este teste prende a distinção
   * das duas superfícies em vez da cor específica.
   */
  it('a superfície de espera se distingue do fundo do app', () => {
    expect(midia.superficieDeEspera).not.toBe(cor.mist);
    expect(razaoDeContraste(midia.superficieDeEspera, cor.mist)).toBeGreaterThan(1.1);
  });
});

describe('o limite achado ao especificar a camada visual', () => {
  /**
   * `muted` sobre `signal-50` dá 4,38:1 e **reprova** a 1.4.3.
   *
   * Não é um defeito da cor: é um par que não pode existir. `signal-50` é a
   * superfície de conteúdo de IA (§1.2), e conteúdo de IA é o texto principal
   * daquele bloco, não um aparte — ele se escreve em `ink`. O risco real é o
   * rótulo de atribuição ("Gerado pelo Estrategista · há 2h") sair em `muted`
   * por hábito, dentro do bloco tingido.
   *
   * Registrado como asserção invertida, no mesmo espírito do teste das bordas
   * decorativas: o número baixo é uma fronteira conhecida, não um descuido. Se
   * alguém escurecer `muted` no futuro, este teste avisa que a proibição
   * abaixo deixou de ser necessária.
   */
  it('muted não serve sobre signal-50 — texto de bloco de IA vai em ink', () => {
    expect(contrasteArredondado(cor.muted, cor.signal50)).toBe(4.38);
    expect(razaoDeContraste(cor.muted, cor.signal50)).toBeLessThan(MINIMO.textoNormal);
    expect(razaoDeContraste(cor.ink, cor.signal50)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });
});

describe('o véu da coluna de mídia', () => {
  /**
   * O caso que o §1.10 declarava incalculável, tornado calculável.
   *
   * A regra da miniatura — "a superfície de espera nunca recebe texto, porque
   * sobre ela o contraste dependeria da imagem" — está certa e continua
   * valendo. O que a tela de entrada acrescenta é que a dependência pode ser
   * **cortada**: com um véu opaco o bastante por cima, o resultado deixa de
   * ser função da foto e passa a ter um teto.
   *
   * Branco puro é o pior caso porque é a foto mais clara que existe. Nenhuma
   * fotografia real chega lá — logo, medir contra ele mede contra todas.
   */
  const veu = midia.veu;
  const piorCaso = mistura(veu.cor, cor.paper, veu.opacidade);

  it('a foto mais clara possível ainda sustenta texto branco', () => {
    expect(piorCaso).toBe('#545454');
    expect(contrasteArredondado(cor.paper, piorCaso)).toBe(7.57);
    expect(razaoDeContraste(cor.paper, piorCaso)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });

  /**
   * O slot vazio é o estado em que a tela vive até a foto chegar, então ele
   * não pode ser o estado que reprova. Como `line` é mais escuro que branco,
   * ele passa por consequência — mas prendê-lo aqui é o que impede que uma
   * futura superfície de espera mais clara quebre a garantia sem aviso.
   */
  it('vale também sobre a superfície de espera, que é o estado sem foto', () => {
    const semFoto = mistura(veu.cor, midia.superficieDeEspera, veu.opacidade);
    expect(razaoDeContraste(cor.paper, semFoto)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
    expect(razaoDeContraste(cor.paper, semFoto)).toBeGreaterThan(
      razaoDeContraste(cor.paper, piorCaso),
    );
  });

  /**
   * A margem não é conforto, é orçamento para o gradiente.
   *
   * O véu não cobre a coluna inteira em opacidade cheia — o topo da foto fica
   * limpo e a opacidade sobe até o máximo na faixa de baixo, onde a marca
   * pousa. Se alguém posicionar a marca alguns pixels acima da faixa cheia,
   * o alfa real ali é menor que o nominal.
   *
   * Esta asserção é a razão de o véu ser 0,70 e não 0,65: a 0,65 a faixa
   * cheia passava e este trecho reprovava com 4,41:1. O teste foi escrito
   * antes de o número ser escolhido, e foi ele que escolheu o número.
   */
  it('sobra margem sobre o piso da 1.4.3 para o trecho em gradiente', () => {
    const meioDoGradiente = mistura(veu.cor, cor.paper, veu.opacidade * 0.85);
    expect(razaoDeContraste(cor.paper, meioDoGradiente)).toBeGreaterThanOrEqual(MINIMO.textoNormal);
  });
});
