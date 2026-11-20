import type { Vec3 } from '../../tools/pipeline/types.ts';

export type ThemeId = 'claro' | 'escuro';

export interface Theme {
  id: ThemeId;
  label: string;
  /** Fundo em gradiente vertical; `vignette` 0–1 escurece os cantos. */
  background: { top: number; bottom: number; vignette: number };
  /** `glow`: quanto os anéis da plataforma emitem luz. */
  floor: { color: number; ring: number; roughness: number; glow: number };
  /** Contorno da peça em destaque. */
  outline: number;
  /** Brilho da peça em destaque e sua intensidade. */
  glow: number;
  glowStrength: number;
  /** Fator de cor dos vizinhos enquanto há destaque (1 = não escurece). */
  neighborDim: number;
  bloom: { strength: number; radius: number };
  exposure: number;
  /** Ambiente de estúdio procedural (reflexos e luz indireta). */
  envIntensity: number;
  envBackground: number;
  envPanels: { size: [number, number]; color: number; intensity: number; position: Vec3 }[];
  lights: {
    hemi: { sky: number; ground: number; intensity: number };
    key: { color: number; intensity: number; position: Vec3 };
    rim: { color: number; intensity: number; position: Vec3 };
  };
  /** Pele de vidro: opacidade de frente e na borda (Fresnel). */
  skin: { color: number; opacityFacing: number; opacityEdge: number };
  /** Modo Holográfico: cor do miolo, cor da borda e quanto a borda emite luz. */
  holo: { base: number; rim: number; glow: number };
  ui: { text: number; textDim: number; panel: number; panelBorder: number; accent: number; footerBand: number };
}

export const THEMES: Record<ThemeId, Theme> = {
  claro: {
    id: 'claro',
    label: 'Claro',
    background: { top: 0xc6d2dc, bottom: 0x94a6b6, vignette: 0.18 },
    floor: { color: 0xaebbc6, ring: 0x5f8fae, roughness: 0.75, glow: 0.05 },
    outline: 0x004b78,
    glow: 0xff9a3d,
    glowStrength: 0.9,
    neighborDim: 0.82,
    bloom: { strength: 0.45, radius: 0.5 },
    exposure: 0.8,
    envIntensity: 0.65,
    envBackground: 0x8d99a5,
    envPanels: [
      { size: [6, 6], color: 0xffffff, intensity: 7, position: [0, 6, 0] },
      { size: [4, 6], color: 0xfff1e0, intensity: 4, position: [5, 2, 3] },
      { size: [4, 6], color: 0xd8ecff, intensity: 3.5, position: [-5, 2, -3] },
      { size: [8, 2], color: 0xffffff, intensity: 2.5, position: [0, 1, 6] },
    ],
    lights: {
      hemi: { sky: 0xffffff, ground: 0x8a8f96, intensity: 0.45 },
      key: { color: 0xfff4e6, intensity: 2.0, position: [1.6, 3, 2.2] },
      rim: { color: 0xbfe6ff, intensity: 0.9, position: [-2, 1.8, -2] },
    },
    skin: { color: 0xd9a383, opacityFacing: 0.1, opacityEdge: 0.6 },
    holo: { base: 0xe3edf4, rim: 0x00608f, glow: 0 },
    ui: { text: 0x10202c, textDim: 0x3c4c58, panel: 0xf2f6f9, panelBorder: 0x7fa3ba, accent: 0x00608f, footerBand: 0xe9eef2 },
  },
  escuro: {
    id: 'escuro',
    label: 'Escuro',
    background: { top: 0x0c1a28, bottom: 0x04070c, vignette: 0.45 },
    floor: { color: 0x0b1622, ring: 0x3de8ff, roughness: 0.35, glow: 0.9 },
    outline: 0x3de8ff,
    glow: 0xffb070,
    glowStrength: 0.55,
    neighborDim: 0.75,
    bloom: { strength: 0.7, radius: 0.5 },
    exposure: 1,
    envIntensity: 0.9,
    envBackground: 0x05080c,
    envPanels: [
      { size: [6, 6], color: 0xffffff, intensity: 6, position: [0, 6, 0] },
      { size: [4, 6], color: 0xfff1e0, intensity: 3.5, position: [5, 2, 3] },
      { size: [4, 6], color: 0x9fe8ff, intensity: 3, position: [-5, 2, -3] },
      { size: [8, 2], color: 0xffffff, intensity: 2, position: [0, 1, 6] },
    ],
    lights: {
      hemi: { sky: 0xdfefff, ground: 0x1a1410, intensity: 0.6 },
      key: { color: 0xffffff, intensity: 2.2, position: [1.5, 2.5, 2] },
      rim: { color: 0x3de8ff, intensity: 1.4, position: [-2, 1.5, -2] },
    },
    skin: { color: 0x9fd8e8, opacityFacing: 0.06, opacityEdge: 0.5 },
    holo: { base: 0x021018, rim: 0x3de8ff, glow: 0.9 },
    ui: { text: 0xd8eef5, textDim: 0x8fa9b5, panel: 0x08121c, panelBorder: 0x1f5f6e, accent: 0x3de8ff, footerBand: 0x05090f },
  },
};

/** Tema de quem chega pela primeira vez: o escuro, escolhido pelo dono (o clarão da abertura se abre sobre ele). */
export const DEFAULT_THEME: ThemeId = 'escuro';
export const THEME_STORAGE_KEY = 'atlas.tema';

const isTheme = (v: string | null): v is ThemeId => v === 'claro' || v === 'escuro';

/** `?tema=` na URL vence a escolha salva; valor inválido cai no padrão. */
export function resolveTheme(search: string, stored: string | null): ThemeId {
  const fromUrl = new URLSearchParams(search).get('tema');
  if (isTheme(fromUrl)) return fromUrl;
  return isTheme(stored) ? stored : DEFAULT_THEME;
}
