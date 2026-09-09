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
  sidebar: '248px',
  paddingConteudo: '32px',
  /** Formulário e texto de leitura. Medida máxima de 65 caracteres (§1.4). */
  larguraDeLeitura: '720px',
  /** §1.6 — breakpoint único. */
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
  familia: "'Geist', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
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

/** §4 — foco sempre visível. */
export const foco = {
  espessura: '2px',
  offset: '2px',
  cor: cor.signal600,
} as const;
