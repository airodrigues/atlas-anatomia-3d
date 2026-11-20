import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { Theme } from './themes.ts';

/** Cor em valores de tela (sRGB 0–1), para o que é desenhado depois do ajuste de tom. */
const display = (hex: number) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

/** Uniforms compartilhados por materiais, cenário e pós: trocar de tema só muda valores, sem recompilar shaders. */
export function createThemeUniforms() {
  return {
    outline: uniform(new THREE.Vector3()),
    bgTop: uniform(new THREE.Vector3()),
    bgBottom: uniform(new THREE.Vector3()),
    vignette: uniform(0),
    glow: uniform(new THREE.Color()),
    glowStrength: uniform(0),
    neighborDim: uniform(1),
    skinColor: uniform(new THREE.Color()),
    skinFacing: uniform(0.1),
    skinEdge: uniform(0.5),
    floorColor: uniform(new THREE.Color()),
    floorRing: uniform(new THREE.Color()),
    floorGlow: uniform(0),
    accent: uniform(new THREE.Color()),
    holoBase: uniform(new THREE.Color()),
    holoRim: uniform(new THREE.Color()),
    holoGlow: uniform(0),
    /** 1 = variação de tom por peça ligada (0 só para comparação em teste). */
    variationK: uniform(1),
  };
}
export type ThemeUniforms = ReturnType<typeof createThemeUniforms>;

export function applyThemeUniforms(U: ThemeUniforms, t: Theme): void {
  U.outline.value.copy(display(t.outline));
  U.bgTop.value.copy(display(t.background.top));
  U.bgBottom.value.copy(display(t.background.bottom));
  U.vignette.value = t.background.vignette;
  U.glow.value.setHex(t.glow);
  U.glowStrength.value = t.glowStrength;
  U.neighborDim.value = t.neighborDim;
  U.skinColor.value.setHex(t.skin.color);
  U.skinFacing.value = t.skin.opacityFacing;
  U.skinEdge.value = t.skin.opacityEdge;
  U.floorColor.value.setHex(t.floor.color);
  U.floorRing.value.setHex(t.floor.ring);
  U.floorGlow.value = t.floor.glow;
  U.accent.value.setHex(t.ui.accent);
  U.holoBase.value.setHex(t.holo.base);
  U.holoRim.value.setHex(t.holo.rim);
  U.holoGlow.value = t.holo.glow;
}
