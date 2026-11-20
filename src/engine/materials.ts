import * as THREE from 'three/webgpu';
import {
  batchIndirectIndex, bumpMap, float, hash, int, ivec2, mix, mrt, mx_noise_float, mx_worley_noise_float,
  normalView, positionViewDirection, positionWorld, textureLoad, uniform, userData, vec3, vec4,
} from 'three/tsl';
import type { Layer, Tissue } from '../../tools/pipeline/types.ts';
import type { ThemeUniforms } from './theme-uniforms.ts';
import { TISSUE_PRESETS, type DetailKind } from './tissue-presets.ts';

/** Largura da textura de estado (1 texel por gid). */
export const STATE_WIDTH = 128;
/** Abaixo disto o material é "vidro": não grava id (o mouse o atravessa). */
export const PICKABLE_OPACITY = 0.5;

type UniformFloat = { value: number };
type FloatNode = ReturnType<typeof float>;

export interface MaterialNodes {
  /** R8, STATE_WIDTH de largura: intensidade do destaque (0–255) por gid. */
  stateTexture: THREE.DataTexture;
  /** 0–1: quanto escurecer quem não está em destaque. */
  dim: UniformFloat & object;
  theme: ThemeUniforms;
}

/** Altura do relevo procedural (≈ −1…1), em espaço de mundo: não depende de UV. `scale` em ciclos por metro. */
function detailHeight(kind: DetailKind, scale: FloatNode): FloatNode {
  const p = positionWorld.mul(scale);
  switch (kind) {
    case 'fibers': {
      // fibras ao longo do eixo do corpo (Y): ruído esticado
      const q = p.mul(vec3(1, 0.08, 1));
      return mx_noise_float(q).add(mx_noise_float(q.mul(3.1)).mul(0.4)) as FloatNode;
    }
    case 'cells':
      return mx_worley_noise_float(p).mul(2).sub(1) as FloatNode;
    case 'pores':
      // poros = vales de um ruído mais grosso + grão fino
      return mx_noise_float(p).abs().oneMinus().mul(2).sub(1).add(mx_noise_float(p.mul(4.3)).mul(0.35)) as FloatNode;
    default:
      return mx_noise_float(p).add(mx_noise_float(p.mul(2.7)).mul(0.5)) as FloatNode;
  }
}

/**
 * Um material por (camada, tecido), montado a partir do preset do tecido e das fichas do tema.
 * Cada um calcula o gid da instância e grava os alvos `id` e `emissive` (regras no Plano 2).
 *
 * Os valores do preset entram como **uniforms**, não como constantes: assim todos os tecidos com o mesmo
 * tipo de relevo compartilham o mesmo programa de GPU (poucos shaders para compilar na abertura).
 */
const uColor = (hex: number) => uniform(new THREE.Color(hex));
const uFloat = (v: number) => uniform(v);
interface PresetUniforms {
  color: ReturnType<typeof uColor>;
  rimColor: ReturnType<typeof uColor>;
  rim: ReturnType<typeof uFloat>;
  variation: ReturnType<typeof uFloat>;
  scale: ReturnType<typeof uFloat>;
  strength: ReturnType<typeof uFloat>;
}

export class MaterialFactory {
  private readonly cache = new Map<string, THREE.MeshPhysicalNodeMaterial>();
  private readonly presetUniforms = new Map<Tissue, PresetUniforms>();
  /** Opacidades fixadas por camada (sem entrada: 1; a pele sem entrada usa o vidro do tema). */
  private readonly opacity = new Map<Layer, number>();

  constructor(private readonly nodes: MaterialNodes) {}

  get(layer: Layer, tissue: Tissue): THREE.MeshPhysicalNodeMaterial {
    const key = `${layer}|${tissue}`;
    let mat = this.cache.get(key);
    if (!mat) {
      mat = new THREE.MeshPhysicalNodeMaterial();
      mat.name = key;
      this.configure(mat, layer, tissue);
      this.cache.set(key, mat);
    }
    return mat;
  }

  /** Opacidade da camada (cabelo/pelos ficam sempre opacos). */
  setLayerOpacity(layer: Layer, opacity: number): void {
    this.opacity.set(layer, opacity);
    this.reconfigure((l) => l === layer);
  }

  /** Reconfigura os materiais existentes (todos, ou os que passam no filtro). */
  reconfigure(filter: (layer: Layer, tissue: Tissue) => boolean = () => true): void {
    for (const [key, mat] of this.cache) {
      const [l, t] = key.split('|') as [Layer, Tissue];
      if (!filter(l, t)) continue;
      this.configure(mat, l, t);
      mat.needsUpdate = true;
    }
  }

  private uniformsFor(tissue: Tissue): PresetUniforms {
    let u = this.presetUniforms.get(tissue);
    if (!u) {
      const P = TISSUE_PRESETS[tissue];
      u = {
        color: uColor(P.color),
        rimColor: uColor(P.rimColor),
        rim: uFloat(P.rim * 0.55),
        variation: uFloat(2 * P.variation),
        scale: uFloat(P.detail.scale),
        strength: uFloat(P.detail.strength),
      };
      this.presetUniforms.set(tissue, u);
    }
    return u;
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
    const P = TISSUE_PRESETS[tissue];
    const PU = this.uniformsFor(tissue);
    const glass = this.isThemeGlass(layer, tissue);
    const opacity = glass ? 0 : this.opacityOf(layer, tissue);
    const translucent = opacity < 1;
    mat.transparent = translucent;
    mat.opacity = glass ? 1 : opacity;
    mat.depthWrite = !translucent;
    mat.side = translucent ? THREE.FrontSide : THREE.DoubleSide;

    mat.roughness = P.roughness;
    mat.clearcoat = glass ? 0 : P.clearcoat;
    mat.specularIntensity = glass ? 0.25 : 1; // vidro: quase sem reflexo de frente, para a borda (Fresnel) se destacar
    mat.clearcoatRoughness = P.clearcoatRoughness;
    mat.sheen = P.sheen;
    mat.sheenRoughness = 0.5;

    const idBase = userData('idBase', 'float') as unknown as FloatNode; // os tipos do three não expõem os operadores neste nó
    const gid = idBase.add(float(batchIndirectIndex));
    const amount = textureLoad(this.nodes.stateTexture, ivec2(int(gid.mod(STATE_WIDTH)), int(gid.div(STATE_WIDTH).floor()))).r;
    const dim = this.nodes.dim as never;

    // 0 de frente, 1 na silhueta
    const facing = normalView.dot(positionViewDirection).abs().clamp(0, 1);
    const edge = facing.oneMinus();

    // cor: preset com leve variação por peça (ou o vidro do tema, na pele)
    const tint = float(1).add(hash(gid).sub(0.5).mul(PU.variation).mul(U.variationK));
    const base = glass ? U.skinColor : PU.color.mul(tint);
    mat.colorNode = base.mul(mix(float(1), U.neighborDim, float(dim).mul(amount.oneMinus())));
    mat.opacityNode = glass ? mix(U.skinFacing, U.skinEdge, edge.pow(2)) : null;

    // relevo procedural
    mat.normalNode = !glass && P.detail.kind !== 'none' ? bumpMap(detailHeight(P.detail.kind, PU.scale as unknown as FloatNode).mul(PU.strength)) : null;

    // emissão de cena = brilho do destaque + borda translúcida; só o brilho vai para o alvo `emissive` (bloom)
    const glow = U.glow.mul(amount).mul(U.glowStrength);
    const rim = PU.rimColor.mul(edge.pow(3)).mul(PU.rim);
    mat.emissiveNode = glass ? glow : glow.add(rim);
    mat.mrtNode = mrt({
      // alfa 0 em material translúcido: não apaga o brilho de quem está atrás
      emissive: vec4(glow, translucent ? 0 : 1),
      id: opacity >= PICKABLE_OPACITY ? vec4(gid.mod(256).div(255), gid.div(256).floor().div(255), amount, 1) : vec4(0, 0, 0, 0),
    });
  }
}
