import type { BBox, Vec3 } from '../../tools/pipeline/types.ts';
import { easeOutCubic, hoverMatrix, scaleFor } from './hover-math.ts';

/** Duração da subida e da descida do destaque. */
export const HOVER_MS = 180;

interface Deps {
  boxOf(gid: number): BBox | null;
  /** 1 byte por gid: intensidade do destaque (0–255), lida pelos materiais. */
  state: Uint8Array;
  markStateDirty(): void;
  setMatrix(gid: number, m: Float32Array): void;
  baseMatrix(gid: number): ArrayLike<number>;
  isLoaded(gid: number): boolean;
  /** 0–1: quanto escurecer as estruturas fora do destaque. */
  setDim(v: number): void;
}

interface Item {
  center: Vec3;
  scale: number;
  /** Progresso linear 0–1. */
  t: number;
  rising: boolean;
}

const _m = new Float32Array(16);
/**
 * Sem avanço em direção à câmera: medido no Plano 2, avançar 2 cm fazia a peça acesa tapar os vizinhos
 * (6 de 65 estruturas ficavam inalcançáveis pelo mouse numa varredura). Só o aumento em torno do centro.
 */
const NO_ADVANCE: Vec3 = [0, 0, 0];

/**
 * Destaque de um conjunto de estruturas: cada peça cresce em torno do PRÓPRIO centro e acende.
 * (Com um centro comum, num grupo grande as peças das pontas andariam ~1,5 cm e tapariam vizinhos.)
 * As peças do alvo sobem até 1; as que saíram do alvo descem até 0 e voltam à matriz base.
 */
export class HighlightController {
  private readonly items = new Map<number, Item>();

  constructor(private readonly deps: Deps) {}

  get active(): boolean {
    return this.items.size > 0;
  }

  /** Conjunto vazio = limpar. Peças que continuam no alvo não reiniciam a animação. */
  setTarget(gids: number[]): void {
    const wanted = new Set(gids.filter((g) => this.deps.isLoaded(g)));
    for (const [gid, item] of this.items) item.rising = wanted.has(gid);
    for (const gid of wanted) {
      if (this.items.has(gid)) continue;
      const box = this.deps.boxOf(gid);
      if (!box) continue;
      const diagonal = Math.hypot(box[1][0] - box[0][0], box[1][1] - box[0][1], box[1][2] - box[0][2]);
      this.items.set(gid, {
        center: [(box[0][0] + box[1][0]) / 2, (box[0][1] + box[1][1]) / 2, (box[0][2] + box[1][2]) / 2],
        scale: scaleFor(diagonal),
        t: 0,
        rising: true,
      });
    }
  }

  /** `dt` em ms. */
  update(dt: number): void {
    if (!this.items.size) return;
    const { deps } = this;
    let dim = 0;
    for (const [gid, item] of this.items) {
      item.t = Math.min(1, Math.max(0, item.t + ((item.rising ? 1 : -1) * dt) / HOVER_MS));
      const amount = easeOutCubic(item.t);
      dim = Math.max(dim, amount);
      deps.state[gid] = Math.round(amount * 255);
      if (!item.rising && item.t === 0) {
        deps.setMatrix(gid, new Float32Array(deps.baseMatrix(gid)));
        this.items.delete(gid);
      } else {
        deps.setMatrix(gid, hoverMatrix(_m, deps.baseMatrix(gid), item.center, 1 + (item.scale - 1) * amount, NO_ADVANCE));
      }
    }
    deps.markStateDirty();
    deps.setDim(dim);
  }
}
