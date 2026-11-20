import * as THREE from 'three/webgpu';
import { batchIndirectIndex, color, float, int, ivec2, mix, mrt, textureLoad, userData, vec4 } from 'three/tsl';
import type { Layer, Tissue } from '../../tools/pipeline/types.ts';
import type { ThemeUniforms } from './theme-uniforms.ts';
import { tissueColor } from './tissue-colors.ts';

/** Largura da textura de estado (1 texel por gid). */
export const STATE_WIDTH = 128;
/** Abaixo disto o material é "vidro": não grava id (o mouse o atravessa). */
export const PICKABLE_OPACITY = 0.5;


type UniformFloat = { value: number };

export interface MaterialNodes {
  /** R8, STATE_WIDTH de largura: intensidade do destaque (0–255) por gid. */
  stateTexture: THREE.DataTexture;
  /** 0–1: quanto escurecer quem não está em destaque. */
  dim: UniformFloat & object;
  theme: ThemeUniforms;
}

/**
 * Materiais provisórios (cor lisa por tecido; o visual definitivo é do Plano 3), um por (camada, tecido).
 * Cada um calcula o gid da instância e grava o alvo `id` (ver Restrições do Plano 2).
 */
export class MaterialFactory {
  private readonly cache = new Map<string, THREE.MeshPhysicalNodeMaterial>();
  /** Opacidades fixadas por camada (sem entrada: 1; a pele sem entrada usa o vidro do tema). */
  private readonly opacity = new Map<Layer, number>();

  constructor(private readonly nodes: MaterialNodes) {}

  get(layer: Layer, tissue: Tissue): THREE.MeshPhysicalNodeMaterial {
    const key = `${layer}|${tissue}`;
    let mat = this.cache.get(key);
    if (!mat) {
      mat = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
      mat.name = key;
      this.configure(mat, layer, tissue);
      this.cache.set(key, mat);
    }
    return mat;
  }

  /** Opacidade da camada (cabelo/pelos ficam sempre opacos). */
  setLayerOpacity(layer: Layer, opacity: number): void {
    this.opacity.set(layer, opacity);
    for (const [key, mat] of this.cache) {
      const [l, t] = key.split('|') as [Layer, Tissue];
      if (l !== layer) continue;
      this.configure(mat, l, t);
      mat.needsUpdate = true;
    }
  }

  private opacityOf(layer: Layer, tissue: Tissue): number {
    return tissue === 'hair' ? 1 : (this.opacity.get(layer) ?? 1);
  }

  /** Pele sem opacidade fixada = vidro do tema. */
  private isThemeGlass(layer: Layer, tissue: Tissue): boolean {
    return layer === 'skin' && tissue === 'skin' && !this.opacity.has(layer);
  }

  private configure(mat: THREE.MeshPhysicalNodeMaterial, layer: Layer, tissue: Tissue): void {
    const U = this.nodes.theme;
    const glass = this.isThemeGlass(layer, tissue);
    const opacity = glass ? 0 : this.opacityOf(layer, tissue);
    const translucent = opacity < 1;
    mat.transparent = translucent;
    mat.opacity = glass ? 1 : opacity;
    mat.opacityNode = glass ? U.skinFacing : null;
    mat.depthWrite = !translucent;
    mat.side = translucent ? THREE.FrontSide : THREE.DoubleSide;

    const idBase = userData('idBase', 'float') as unknown as ReturnType<typeof float>; // os tipos do three não expõem os operadores neste nó
    const gid = idBase.add(float(batchIndirectIndex));
    const amount = textureLoad(this.nodes.stateTexture, ivec2(int(gid.mod(STATE_WIDTH)), int(gid.div(STATE_WIDTH).floor()))).r;
    const dim = this.nodes.dim as never;

    const base = glass ? U.skinColor : color(tissueColor(tissue));
    mat.colorNode = base.mul(mix(float(1), U.neighborDim, float(dim).mul(amount.oneMinus())));
    const glow = U.glow.mul(amount).mul(U.glowStrength);
    mat.emissiveNode = glow;
    mat.mrtNode = mrt({
      // alfa 0 em material translúcido: não apaga o brilho de quem está atrás
      emissive: vec4(glow, translucent ? 0 : 1),
      id: opacity >= PICKABLE_OPACITY ? vec4(gid.mod(256).div(255), gid.div(256).floor().div(255), amount, 1) : vec4(0, 0, 0, 0),
    });
  }
}
