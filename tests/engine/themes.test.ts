import { test, expect } from 'vitest';
import { contrastRatio, MAX_RENDER_PIXELS, relativeLuminance, renderScale } from '../../src/engine/color-math.ts';
import { DEFAULT_THEME, resolveTheme, THEMES, type ThemeId } from '../../src/engine/themes.ts';
import { ATLAS_COLORS, ORGANIC, TISSUE_PRESETS } from '../../src/engine/tissue-presets.ts';
import { ALL_LAYERS, ALL_TISSUES } from '../../tools/pipeline/types.ts';

test('contraste WCAG', () => {
  expect(contrastRatio(0xffffff, 0x000000)).toBeCloseTo(21, 0);
  expect(contrastRatio(0x777777, 0x777777)).toBeCloseTo(1);
  expect(contrastRatio(0x000000, 0xffffff)).toBeCloseTo(21, 0); // simétrico
});

test('escala de renderização: 1,5× com teto de pixels (9 MP), nunca abaixo de 1', () => {
  expect(MAX_RENDER_PIXELS).toBe(9_000_000);
  expect(renderScale(1920, 1080, 1)).toBe(1.5);
  expect(renderScale(1920, 1080, 2)).toBeCloseTo(Math.sqrt(MAX_RENDER_PIXELS / (1920 * 1080 * 4)), 5);
  expect(renderScale(3840, 2160, 2)).toBe(1);
  const s = renderScale(2560, 1440, 1.5);
  expect(2560 * 1440 * 1.5 * 1.5 * s * s).toBeLessThanOrEqual(MAX_RENDER_PIXELS + 1);
});

test('tema padrão é o escuro; URL vence o salvo; valor inválido cai no padrão', () => {
  expect(DEFAULT_THEME).toBe('escuro');
  expect(resolveTheme('?tema=escuro', 'claro')).toBe('escuro');
  expect(resolveTheme('?tema=claro', 'escuro')).toBe('claro');
  expect(resolveTheme('', 'claro')).toBe('claro');
  expect(resolveTheme('', 'xyz')).toBe('escuro');
  expect(resolveTheme('?tema=nada', null)).toBe('escuro');
});

test.each(Object.keys(THEMES) as ThemeId[])('tema %s: contorno e interface legíveis', (id) => {
  const t = THEMES[id];
  expect(t.id).toBe(id);
  expect(contrastRatio(t.outline, t.background.top)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(t.outline, t.background.bottom)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(t.ui.text, t.ui.panel)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(t.ui.textDim, t.ui.panel)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(t.ui.text, t.ui.footerBand)).toBeGreaterThanOrEqual(4.5);
  expect(t.envPanels.length).toBeGreaterThanOrEqual(3);
  expect(t.skin.opacityEdge).toBeGreaterThan(t.skin.opacityFacing);
  expect(t.skin.opacityFacing).toBeLessThan(0.5); // de frente o mouse atravessa a pele
});

test('tema claro é claro, mas não branco; tema escuro é escuro', () => {
  for (const c of [THEMES.claro.background.top, THEMES.claro.background.bottom]) {
    expect(relativeLuminance(c)).toBeGreaterThan(0.3);
    expect(relativeLuminance(c)).toBeLessThan(0.8);
  }
  expect(relativeLuminance(THEMES.escuro.background.top)).toBeLessThan(0.05);
});

test('todo tecido tem preset válido e nenhum tecido orgânico é "plástico"', () => {
  for (const t of ALL_TISSUES) {
    const p = TISSUE_PRESETS[t];
    expect(p, t).toBeDefined();
    for (const v of [p.roughness, p.clearcoat, p.clearcoatRoughness, p.rim, p.sheen]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    expect(p.variation).toBeLessThanOrEqual(0.1);
  }
  expect(ORGANIC).not.toContain('reference');
  expect(ORGANIC.length).toBe(ALL_TISSUES.length - 1);
  for (const t of ORGANIC) {
    const p = TISSUE_PRESETS[t];
    expect(p.clearcoat > 0 || p.rim > 0, `${t} sem verniz nem borda`).toBe(true);
    expect(p.detail.kind, `${t} sem relevo`).not.toBe('none');
    expect(p.detail.scale).toBeGreaterThan(0);
    expect(p.detail.strength).toBeGreaterThan(0);
  }
});

test('modo Atlas: toda camada tem cor, e artérias × veias são bem diferentes', () => {
  for (const l of ALL_LAYERS) expect(typeof ATLAS_COLORS[l]).toBe('number');
  expect(ATLAS_COLORS.arteries >> 16).toBeGreaterThan(180); // vermelho
  expect(ATLAS_COLORS.veins & 255).toBeGreaterThan(180); // azul
});

test.each(Object.keys(THEMES) as ThemeId[])('tema %s: o modo Holográfico tem cores próprias e legíveis', (id) => {
  const { holo, background } = THEMES[id];
  expect(contrastRatio(holo.base, holo.rim)).toBeGreaterThanOrEqual(3); // borda destaca do miolo
  // o corpo não some no fundo nem vira uma mancha escura sobre fundo claro
  const sameSide = relativeLuminance(holo.base) > 0.3 === relativeLuminance(background.top) > 0.3;
  expect(sameSide).toBe(true);
});
