/** Luminância relativa WCAG de uma cor 0xRRGGBB (0–1). */
export function relativeLuminance(hex: number): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((hex >> 16) & 255) + 0.7152 * lin((hex >> 8) & 255) + 0.0722 * lin(hex & 255);
}

/** Razão de contraste WCAG entre duas cores (1–21). */
export function contrastRatio(a: number, b: number): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Superamostragem máxima e teto de pixels renderizados por quadro.
 * 9 MP (não 12): medido no Plano 3, com 12 MP a detecção sob o mouse em 4K passava de 16 ms (17,6 ms); com 9 MP fica em ~9 ms.
 */
export const MAX_SUPERSAMPLE = 1.5;
export const MAX_RENDER_PIXELS = 9_000_000;

/** Fator aplicado sobre o devicePixelRatio: até 1,5×, respeitando o teto de pixels, nunca abaixo de 1. */
export function renderScale(cssW: number, cssH: number, dpr: number): number {
  const cap = Math.sqrt(MAX_RENDER_PIXELS / Math.max(1, cssW * cssH * dpr * dpr));
  return Math.max(1, Math.min(MAX_SUPERSAMPLE, cap));
}

export const cssColor = (hex: number, alpha = 1): string =>
  `rgb(${(hex >> 16) & 255} ${(hex >> 8) & 255} ${hex & 255} / ${alpha})`;
