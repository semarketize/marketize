/**
 * Tokens do design system — fonte única. `tokens.css` é gerado a partir
 * daqui por `pnpm --filter @marketize/ui gerar-css`, e um teste falha se
 * os dois saírem de sincronia.
 *
 * Deriva de docs/design-system.md §1 e do ADR-0005. Escopo da v1: tema
 * claro apenas. A moldura escura do painel gestor (`shell`) é marcação de
 * contexto, não um tema — ela não tem par claro.
 */

export const cor = {
  // §1.1 — neutros, com viés frio deliberado para conversarem com o azul
  // da marca em vez de brigarem com ele.
  ink: '#0A0A0A',
  paper: '#FFFFFF',
  mist: '#F6F7F9',
  /** Divisor decorativo. 1,20:1 — isento da 1.4.11 por não ser limite de controle. */
  line: '#E8EAEE',
  /**
   * Limite de controle: input, select, checkbox. Precisa dos 3:1 da 1.4.11
   * em toda superfície onde um controle pode pousar — não só sobre branco.
   *
   * Era #8A919C, que dava 3,18:1 sobre paper e reprovava sobre mist (2,96),
   * signal-50 (2,88) e signal-100 (2,51). Como mist é o fundo do app, um
   * input desenhado ali reprovava. Escurecido preservando a relação entre
   * canais (B +18, G +7 sobre R), o que mantém o viés frio intacto.
   * Ver ADR-0005, emenda de 09/09/2026.
   */
  lineStrong: '#7C838E',
  muted: '#6B7280',

  // §1.2 — azul da marca. Azul é o que a pessoa pode acionar.
  signal50: '#F3F3FB',
  signal100: '#E3E3F7',
  /** Borda em superfície tingida. Decorativa: 1,69:1. */
  signal200: '#C3C3F3',
  signal500: '#4C4CFB',
  signal600: '#2727FA',
  signal700: '#0909DF',
  signal800: '#0909AF',

  // §1.3 — estados. Sempre ponto de 6px mais texto; cor nunca sozinha.
  pendente: '#B45309',
  aprovado: '#15803D',
  rejeitado: '#B91C1C',

  // §6 — moldura do painel gestor. Sinal permanente de contexto perigoso.
  shellDark: '#1A1D24',
} as const;

/** §1.5 — o raio diz o que a coisa é, antes de a pessoa ler o rótulo. */
export const raio = {
  /** O que se aperta: botões, chips, filtros, tags. */
  controle: '999px',
  /** Contêineres: cards e painéis. */
  container: '16px',
  /** O que abre ou recebe texto: inputs, menus, dropdowns. */
  campo: '12px',
  /** Mídia: miniaturas, avatares em conteúdo. */
  midia: '8px',
  /** Estrutura: linhas de tabela, divisores. */
  estrutura: '0',
} as const;

/** §1.6 — base de 8px. */
export const espaco = {
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  6: '24px',
  8: '32px',
  12: '48px',
  16: '64px',
} as const;

export const layout = {
  /**
   * Largura da sidebar.
   *
   * Chegou a ir para 264px quando a categoria "Marketize Tools" trouxe nomes
   * que descrevem a ferramenta em vez de nomeá-la em uma palavra: a 15px,
   * "Gerenciador de anúncios" pedia 258px e o nome era cortado por reticências.
   * Baixar a densidade do menu para 13px resolveu o mesmo problema pela outra
   * ponta — o pior rótulo passou a pedir 231px — e a largura voltou aos 248,
   * com 17px de folga medidos em navegador.
   *
   * Registrado porque a tentação de alargar volta toda vez que um rótulo não
   * cabe, e alargar a moldura é sempre tirar espaço do conteúdo.
   */
  sidebar: '248px',
  paddingConteudo: '32px',
  /** Formulário e texto de leitura. Medida máxima de 65 caracteres (§1.4). */
  larguraDeLeitura: '720px',
  /**
   * Cartão isolado no centro da tela: entrar, criar conta, 404.
   *
   * Existe como token porque a auditoria encontrou 420px e 480px escritos à
   * mão em quatro arquivos — dois valores para a mesma coisa, nenhum na
   * escala. Um só, derivado da medida de leitura: metade dos 720px arredonda
   * para 360, estreito demais para um formulário de três campos; 480 é a
   * largura em que 65 caracteres ainda cabem no corpo de 15px.
   */
  larguraDeCartao: '480px',
  /**
   * A coluna do app do cliente, que não tem moldura (ADR-0016).
   *
   * Com a barra lateral de 248px fora, o conteúdo esticaria até a janela
   * inteira. Numa tela de 1920px uma grade de três cartões vira uma fileira de
   * retângulos largos e rasos, e o olho atravessa a tela entre o rótulo e o
   * número — o oposto do que a medida de leitura protege no texto.
   *
   * 1100px não é sorteado: é o que a vitrine já usava, pela mesma razão, desde
   * antes de existir portal sem moldura.
   */
  larguraDoApp: '1100px',
  /** §1.6 — breakpoint único: o ponto onde a moldura muda. */
  breakpoint: '860px',
  pisoDeSuporte: '360px',
  /** §4 — alvo de toque mínimo. */
  alvoDeToque: '44px',
} as const;

/**
 * §1.4 — Geist, família única. Sem monoespaçada: números tabulares saem do
 * próprio Geist via font-variant-numeric.
 *
 * A pilha de fallback existe porque ainda não está confirmado que a Geist
 * carrega em produção (pendência aberta no CLAUDE.md).
 */
export const tipografia = {
  /**
   * `--fonte-geist` é definida por quem carrega a fonte — os apps, via
   * `next/font`. O design system declara o contrato, não o carregamento:
   * assim o package não depende do Next, e a pilha de fallback vale mesmo
   * se o carregamento falhar.
   */
  familia:
    "var(--fonte-geist), 'Geist', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  escala: {
    /** Corpo em 15px, não nos 14px habituais: o público é dono de restaurante, não desenvolvedor. */
    tituloDePagina: { tamanho: '28px', entrelinha: '1.2', peso: '600' },
    secao: { tamanho: '20px', entrelinha: '1.3', peso: '600' },
    tituloDeCard: { tamanho: '16px', entrelinha: '1.4', peso: '500' },
    corpo: { tamanho: '15px', entrelinha: '1.55', peso: '400' },
    apoio: { tamanho: '13px', entrelinha: '1.5', peso: '400' },
    micro: { tamanho: '12px', entrelinha: '1.4', peso: '500' },
  },
} as const;

/**
 * §1.7 — sombra só onde há altura real. Card não entra nesta lista de
 * propósito: separação de card é por borda `line`. Sombra idêntica embaixo
 * de todo card é decoração fingindo de física.
 */
export const sombra = {
  dropdown: '0 4px 12px rgba(10, 10, 10, 0.08)',
  modal: '0 16px 48px rgba(10, 10, 10, 0.16)',
  toast: '0 8px 24px rgba(10, 10, 10, 0.12)',
} as const;

/** §1.8 — movimento apenas como resposta a ação da pessoa. */
export const movimento = {
  rapido: '120ms',
  padrao: '160ms',
  lento: '200ms',
  curva: 'cubic-bezier(0, 0, 0.2, 1)',
} as const;

/**
 * §1.9 — ícones. Lucide, traço 1.5.
 *
 * A escala é curta de propósito. Ícone não é ilustração: ele repete em forma
 * o que o rótulo já diz, para a leitura ficar mais rápida — nunca para
 * substituir o rótulo. Quatro tamanhos cobrem os quatro papéis reais, e um
 * quinto só convidaria a decidir por gosto.
 *
 * `acao` e `inline` valem 16px e continuam separados porque significam coisas
 * diferentes: um vive dentro de botão, outro dentro de texto corrido. Se um
 * dia o alinhamento óptico exigir divergir, o lugar de mudar já existe.
 */
export const icone = {
  /** Alinhado ao peso do corpo em 400. Traço mais grosso pesa mais que o texto ao lado. */
  traco: '1.5',
  escala: {
    /**
     * Item de menu, ao lado do rótulo.
     *
     * Eram 20px. Baixou para 18 quando o menu do cliente cresceu para nove
     * itens em duas categorias: a 20 o ícone competia com o rótulo em peso e
     * a lista ocupava altura demais para caber junto com o rodapé. O ícone
     * repete em forma o que o rótulo já diz (§1.9) — quando ele briga por
     * atenção com a palavra, está grande demais.
     */
    menu: '18px',
    /** Dentro de botão ou chip. */
    acao: '16px',
    /** Dentro de texto corrido, alinhado ao corpo de 15px. */
    inline: '16px',
    /** Cabeçalho de seção vazia, marcador de tipo em lista. */
    destaque: '24px',
  },
} as const;

/**
 * §1.10 — mídia.
 *
 * Proporções nomeadas em vez de livres porque miniatura de criativo é
 * conteúdo do cliente, e conteúdo do cliente chega em qualquer dimensão. Sem
 * proporção fixa, uma grade de criativos vira uma escada.
 *
 * A superfície de espera é `line`, e não `mist`: `mist` é o fundo do app, então
 * uma caixa pintada de `mist` desaparece em toda tela que não seja um card
 * branco — foi o que a revisão da vitrine pegou, com a miniatura vazia
 * invisível. `line` dá 1,20:1 sobre `paper` e 1,12:1 sobre `mist`: visível nas
 * duas sem gritar, que é o comportamento certo para uma espera.
 *
 * Ela nunca recebe texto — o rótulo da mídia mora fora da caixa. Sobre ela, o
 * contraste dependeria da imagem que vai chegar, que é justamente o que não se
 * pode calcular por código.
 */
export const midia = {
  proporcao: {
    /** Criativo de feed, avatar em conteúdo. */
    quadrado: '1 / 1',
    /** Vídeo, aula, prévia de página. */
    paisagem: '16 / 9',
    /** Story e Reels — o formato que o público de fato usa. */
    retrato: '4 / 5',
    /** Faixa de topo, cabeçalho de curso. */
    capa: '3 / 1',
  },
  superficieDeEspera: cor.line,
  /**
   * O véu que torna calculável o contraste sobre uma foto.
   *
   * O §1.10 proíbe texto sobre a superfície de espera com um argumento que
   * vale igualmente para a foto que vai substituí-la: "o contraste dependeria
   * da imagem, que é justamente o que não se pode calcular por código". Numa
   * miniatura isso encerra o assunto — o rótulo mora fora da caixa.
   *
   * Na coluna de mídia da tela de entrada não encerra: a marca precisa pousar
   * *sobre* a imagem, e uma foto de cliente pode chegar clara ou escura.
   *
   * A saída não é estimar, é limitar. Escurecendo a mídia em 70% de `ink`, o
   * resultado mais claro que a composição consegue produzir é o de uma foto
   * branca inteira — `#545454`, que dá 7,57:1 com texto branco. Qualquer foto
   * real é mais escura que branco puro, logo qualquer foto real passa. O pior
   * caso deixou de depender da imagem, e por isso voltou a ser calculável.
   *
   * **Por que 0,70 e não 0,65.** O véu é gradiente: sobe de transparente no
   * topo até o alfa cheio na faixa de baixo, onde a marca pousa. A 0,65 a
   * faixa cheia passava com 6,29:1, mas o trecho ainda em rampa reprovava —
   * 4,41:1 a 85% do alfa. Uma garantia que só vale se a marca estiver no
   * pixel certo não é garantia. A 0,70 o trecho em rampa dá 5,17:1 e a
   * conformidade para de depender de posicionamento.
   *
   * `test/contraste.test.ts` prende os dois números. Clarear este valor sem
   * refazer a conta reabre exatamente o buraco que ele fecha.
   */
  veu: {
    cor: cor.ink,
    opacidade: 0.7,
  },
} as const;

/**
 * §1.11 — densidade e composição.
 *
 * A largura mínima de cartão é o número que governa toda grade. Abaixo dela a
 * miniatura fica pequena demais para dizer o que mostra, e um cartão de mídia
 * que não comunica a mídia perdeu a razão de existir. Como as grades usam
 * `minmax()` sobre este valor, elas se adaptam ao contêiner sem precisar de
 * um segundo breakpoint — o que preserva a regra de ponto único do §1.6.
 */
export const grade = {
  /** Igual a `espaco.4`: a grade respira na mesma escala que o resto. */
  gutter: espaco[4],
  larguraMinimaDeCartao: '260px',
} as const;

/**
 * §1.11 — altura de linha em lista e tabela.
 *
 * Duas densidades, não três. A compacta vale exatamente o alvo de toque
 * mínimo (§4): é o piso, e chamá-la de compacta deixa explícito que não há
 * nada abaixo dela.
 */
export const densidade = {
  confortavel: '56px',
  compacta: layout.alvoDeToque,
} as const;

/** §4 — foco sempre visível. */
export const foco = {
  espessura: '2px',
  offset: '2px',
  cor: cor.signal600,
} as const;
