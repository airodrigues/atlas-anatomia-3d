import * as THREE from 'three/webgpu';
import {
  batchIndirectIndex, bumpMap, float, hash, int, ivec2, mix, mrt, mx_noise_float, mx_worley_noise_float,
  normalView, positionViewDirection, positionWorld, textureLoad, uniform, userData, vec3, vec4,
} from 'three/tsl';
import type { Layer, Tissue } from '../../tools/pipeline/types.ts';
import type { ThemeUniforms } from './theme-uniforms.ts';
import { ATLAS_COLORS, TISSUE_PRESETS, type DetailKind } from './tissue-presets.ts';
import type { ViewMode } from './modes.ts';

/** Largura da textura de estado (1 texel por gid). */
export const STATE_WIDTH = 128;
/** Abaixo disto o material é "vidro": não grava id (o mouse o atravessa). */
export const PICKABLE_OPACITY = 0.5;
/** Brilho do que fica fora do foco (substitui o desfoque de profundidade do design). */
export const OUT_OF_FOCUS = 0.45;

type UniformFloat = { value: number };
type FloatNode = ReturnType<typeof float>;

export interface MaterialNodes {
  /** R8, STATE_WIDTH de largura: intensidade do destaque (0–255) por gid. */
  stateTexture: THREE.DataTexture;
  /** 0–1: quanto escurecer quem não está em destaque. */
  dim: UniformFloat & object;
  theme: ThemeUniforms;
  /** R8, mesma grade da textura de estado: 255 = a peça está dentro do foco atual. */
  focusTexture: THREE.DataTexture;
  /** 1 quando há foco (o que está fora dele escurece), 0 sem foco. */
  focusK: UniformFloat & object;
  /**
   * Janela de corte: o que está fora do foco, entre `eye` (a câmera) e `center` e a menos de `radius` do eixo,
   * não é desenhado. `eye` é um uniforme à parte para a passada de sombra (outra câmera) cortar igual.
   */
  cut: { eye: object; center: object; radius: UniformFloat & object };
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
  private readonly atlasUniforms = new Map<Layer, ReturnType<typeof uColor>>();
  private mode: ViewMode = 'realista';
  /** Opacidades fixadas por camada (sem entrada: 1; a pele sem entrada usa o vidro do tema). */
  private readonly opacity = new Map<Layer, number>();

  constructor(private readonly nodes: MaterialNodes) {}

  /**
   * `cut`: a versão com a janela de corte. É um material à parte porque o descarte por pixel encarece todos os quadros:
   * a versão comum não o tem, e trocar de versão não recompila nada depois da primeira vez.
   */
  get(layer: Layer, tissue: Tissue, cut = false): THREE.MeshPhysicalNodeMaterial {
    const key = `${layer}|${tissue}${cut ? '|cut' : ''}`;
    let mat = this.cache.get(key);
    if (!mat) {
      mat = new THREE.MeshPhysicalNodeMaterial();
      mat.name = key;
      this.configure(mat, layer, tissue, cut);
      this.cache.set(key, mat);
    }
    return mat;
  }

  setMode(mode: ViewMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.reconfigure();
  }

  private atlasColor(layer: Layer): ReturnType<typeof uColor> {
    let u = this.atlasUniforms.get(layer);
    if (!u) {
      u = uColor(ATLAS_COLORS[layer]);
      this.atlasUniforms.set(layer, u);
    }
    return u;
  }

  /** Opacidade da camada (cabelo/pelos ficam sempre opacos). */
  setLayerOpacity(layer: Layer, opacity: number): void {
    this.opacity.set(layer, opacity);
    this.reconfigure((l) => l === layer);
  }

  /** Desfaz a opacidade fixada: a camada volta ao padrão (a pele volta a ser o vidro do tema). */
  clearLayerOpacity(layer: Layer): void {
    if (!this.opacity.delete(layer)) return;
    this.reconfigure((l) => l === layer);
  }

  /** Reconfigura os materiais existentes (todos, ou os que passam no filtro). */
  reconfigure(filter: (layer: Layer, tissue: Tissue) => boolean = () => true): void {
    for (const [key, mat] of this.cache) {
      const [l, t, variant] = key.split('|') as [Layer, Tissue, string | undefined];
      if (!filter(l, t)) continue;
      this.configure(mat, l, t, variant === 'cut');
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

  private configure(mat: THREE.MeshPhysicalNodeMaterial, layer: Layer, tissue: Tissue, withCut = false): void {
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

    const mode = glass ? 'realista' : this.mode; // a pele de vidro é a mesma em todos os modos
    const realistic = mode === 'realista';
    mat.roughness = realistic ? P.roughness : mode === 'atlas' ? 0.9 : 0.6;
    mat.clearcoat = glass || !realistic ? 0 : P.clearcoat;
    mat.specularIntensity = glass ? 0.25 : 1; // vidro: quase sem reflexo de frente, para a borda (Fresnel) se destacar
    mat.clearcoatRoughness = P.clearcoatRoughness;
    mat.sheen = realistic ? P.sheen : 0;
    mat.sheenRoughness = 0.5;

    const idBase = userData('idBase', 'float') as unknown as FloatNode; // os tipos do three não expõem os operadores neste nó
    const gid = idBase.add(float(batchIndirectIndex));
    const amount = textureLoad(this.nodes.stateTexture, ivec2(int(gid.mod(STATE_WIDTH)), int(gid.div(STATE_WIDTH).floor()))).r;
    const dim = this.nodes.dim as never;
    const cell = ivec2(int(gid.mod(STATE_WIDTH)), int(gid.div(STATE_WIDTH).floor()));
    const inFocus = textureLoad(this.nodes.focusTexture, cell).r;
    const outOfFocus = mix(float(1), float(OUT_OF_FOCUS), float(this.nodes.focusK as never).mul(inFocus.oneMinus()));
    const dimmed = mix(float(1), U.neighborDim, float(dim).mul(amount.oneMinus())).mul(outOfFocus);

    // janela de corte: some o que está fora do foco e na frente da parte em foco
    const cut = this.nodes.cut as unknown as { eye: ReturnType<typeof vec3>; center: ReturnType<typeof vec3>; radius: FloatNode };
    const toFocus = cut.center.sub(cut.eye);
    const depth = toFocus.length();
    const axis = toFocus.div(depth.max(1e-6));
    const rel = positionWorld.sub(cut.eye);
    const along = rel.dot(axis);
    const off = rel.sub(axis.mul(along)).length();
    mat.maskNode = withCut
      ? (cut.radius.lessThanEqual(0).or(inFocus.greaterThan(0.5)).or(along.greaterThanEqual(depth)).or(off.greaterThanEqual(cut.radius)) as never)
      : null;

    // 0 de frente, 1 na silhueta
    const facing = normalView.dot(positionViewDirection).abs().clamp(0, 1);
    const edge = facing.oneMinus();
    const glow = U.glow.mul(amount).mul(U.glowStrength);
    /** O que vai para o alvo `emissive` (vira bloom). */
    let bloomSource: ReturnType<typeof glow.add> | typeof glow = glow;

    mat.opacityNode = glass ? mix(U.skinFacing, U.skinEdge, edge.pow(2)) : null;
    mat.normalNode = null;

    if (mode === 'atlas') {
      // cores didáticas chapadas por camada: metade da cor não depende da luz
      const flat = this.atlasColor(layer);
      mat.colorNode = flat.mul(0.55).mul(dimmed);
      mat.emissiveNode = flat.mul(0.45).mul(dimmed).add(glow);
    } else if (mode === 'holografico') {
      // miolo liso com a borda marcada nas cores do tema (opaco: os ids continuam exatos);
      // no tema escuro a borda também emite luz e vai para o bloom
      const rimMask = edge.pow(2.6);
      const rimLight = U.holoRim.mul(rimMask).mul(U.holoGlow).mul(dimmed);
      mat.colorNode = mix(U.holoBase, U.holoRim, rimMask.mul(0.9)).mul(dimmed);
      mat.emissiveNode = rimLight.add(glow);
      bloomSource = glow.add(rimLight.mul(0.11));
    } else {
      // realista: preset com leve variação por peça (ou o vidro do tema, na pele)
      const tint = float(1).add(hash(gid).sub(0.5).mul(PU.variation).mul(U.variationK));
      const base = glass ? U.skinColor : PU.color.mul(tint);
      mat.colorNode = base.mul(dimmed);
      if (!glass && P.detail.kind !== 'none') {
        mat.normalNode = bumpMap(detailHeight(P.detail.kind, PU.scale as unknown as FloatNode).mul(PU.strength));
      }
      // borda translúcida entra na emissão de cena, mas não no bloom
      mat.emissiveNode = glass ? glow : glow.add(PU.rimColor.mul(edge.pow(3)).mul(PU.rim));
    }

    mat.mrtNode = mrt({
      // alfa 0 em material translúcido: não apaga o brilho de quem está atrás
      emissive: vec4(bloomSource, translucent ? 0 : 1),
      id: opacity >= PICKABLE_OPACITY ? vec4(gid.mod(256).div(255), gid.div(256).floor().div(255), amount, 1) : vec4(0, 0, 0, 0),
    });
  }
}
