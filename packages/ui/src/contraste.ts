/**
 * Contraste calculado, nunca estimado — é invariante do projeto.
 *
 * WCAG 2.1, definições 1.4.3 (texto) e 1.4.11 (componente de interface).
 * A fórmula está aqui inteira em vez de vir de uma dependência porque são
 * vinte linhas de aritmética que não mudam desde 2008, e porque um teste
 * que verifica a documentação não deveria depender de nada que possa
 * discordar dela em silêncio.
 */

export type Rgb = { r: number; g: number; b: number };

export function hexParaRgb(hex: string): Rgb {
  const limpo = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(limpo)) {
    throw new Error(`Hex inválido: ${hex}. Esperado #RRGGBB.`);
  }
  return {
    r: Number.parseInt(limpo.slice(0, 2), 16),
    g: Number.parseInt(limpo.slice(2, 4), 16),
    b: Number.parseInt(limpo.slice(4, 6), 16),
  };
}

/** Luminância relativa — WCAG 2.1, seção "relative luminance". */
export function luminanciaRelativa(cor: Rgb): number {
  const canal = (valor: number): number => {
    const normalizado = valor / 255;
    return normalizado <= 0.04045 ? normalizado / 12.92 : ((normalizado + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(cor.r) + 0.7152 * canal(cor.g) + 0.0722 * canal(cor.b);
}

/** Razão de contraste entre duas cores, de 1:1 a 21:1. */
export function razaoDeContraste(primeira: string, segunda: string): number {
  const a = luminanciaRelativa(hexParaRgb(primeira));
  const b = luminanciaRelativa(hexParaRgb(segunda));
  const clara = Math.max(a, b);
  const escura = Math.min(a, b);
  return (clara + 0.05) / (escura + 0.05);
}

/** Arredondado para duas casas, como a documentação escreve. */
export function contrasteArredondado(primeira: string, segunda: string): number {
  return Math.round(razaoDeContraste(primeira, segunda) * 100) / 100;
}

/** Os pisos da WCAG 2.1 nível AA. */
export const MINIMO = {
  /** 1.4.3 — texto abaixo de 18,66px regular ou 24px bold. */
  textoNormal: 4.5,
  /** 1.4.3 — texto grande. */
  textoGrande: 3,
  /** 1.4.11 — limite de componente de interface e objeto gráfico. */
  componente: 3,
} as const;
