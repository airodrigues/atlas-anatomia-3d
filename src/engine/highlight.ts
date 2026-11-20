import type { BBox, Vec3 } from '../../tools/pipeline/types.ts';
import { advanceFor, easeOutCubic, hoverMatrix, scaleFor } from './hover-math.ts';

/** Duração da subida e da descida do destaque. */
export const HOVER_MS = 180;

interface Deps {
  bboxOf(gids: number[]): BBox | null;
  /** 1 byte por gid: intensidade do destaque (0–255), lida pelos materiais. */
  state: Uint8Array;
  markStateDirty(): void;
  setMatrix(gid: number, m: Float32Array): void;
  baseMatrix(gid: number): ArrayLike<number>;
  isLoaded(gid: number): boolean;
  /** 0–1: quanto escurecer as estruturas fora do destaque. */
  setDim(v: number): void;
}

interface Group {
  key: string;
  gids: number[];
  center: Vec3;
  scale: number;
  advance: number;
  /** Progresso linear 0–1. */
  t: number;
  rising: boolean;
}

const _m = new Float32Array(16);

/**
 * Destaque de um conjunto de estruturas: cresce em torno do centro comum, avança para a câmera e acende.
 * O conjunto atual sobe até 1 enquanto os anteriores descem até 0 (e então voltam à matriz base).
 */
export class HighlightController {
  private groups: Group[] = [];

  constructor(private readonly deps: Deps) {}

  get active(): boolean {
    return this.groups.length > 0;
  }

  /** Conjunto vazio = limpar. */
  setTarget(gids: number[]): void {
    const loaded = [...new Set(gids)].filter((g) => this.deps.isLoaded(g)).sort((a, b) => a - b);
    const key = loaded.join(',');
    for (const g of this.groups) g.rising = g.key === key;
    if (!loaded.length || this.groups.some((g) => g.key === key)) return;

    const box = this.deps.bboxOf(loaded);
    if (!box) return;
    const diagonal = Math.hypot(box[1][0] - box[0][0], box[1][1] - box[0][1], box[1][2] - box[0][2]);
    this.groups.push({
      key,
      gids: loaded,
      center: [(box[0][0] + box[1][0]) / 2, (box[0][1] + box[1][1]) / 2, (box[0][2] + box[1][2]) / 2],
      scale: scaleFor(diagonal),
      advance: advanceFor(diagonal),
      t: 0,
      rising: true,
    });
  }

  /** `dt` em ms; `cameraPos` em coordenadas de mundo. */
  update(dt: number, cameraPos: Vec3): void {
    if (!this.groups.length) return;
    const { deps } = this;
    let dim = 0;
    const finished: Group[] = [];
    // os que descem primeiro: se um gid estiver em dois grupos, vale o que está subindo
    const ordered = [...this.groups].sort((a, b) => Number(a.rising) - Number(b.rising));

    for (const g of ordered) {
      g.t = Math.min(1, Math.max(0, g.t + ((g.rising ? 1 : -1) * dt) / HOVER_MS));
      const amount = easeOutCubic(g.t);
      dim = Math.max(dim, amount);

      const dx = cameraPos[0] - g.center[0];
      const dy = cameraPos[1] - g.center[1];
      const dz = cameraPos[2] - g.center[2];
      const k = (g.advance * amount) / (Math.hypot(dx, dy, dz) || 1);
      const advance: Vec3 = [dx * k, dy * k, dz * k];
      const scale = 1 + (g.scale - 1) * amount;
      const done = !g.rising && g.t === 0;

      for (const gid of g.gids) {
        deps.state[gid] = Math.round(amount * 255);
        if (done) deps.setMatrix(gid, new Float32Array(deps.baseMatrix(gid)));
        else deps.setMatrix(gid, hoverMatrix(_m, deps.baseMatrix(gid), g.center, scale, advance));
      }
      if (done) finished.push(g);
    }

    if (finished.length) this.groups = this.groups.filter((g) => !finished.includes(g));
    deps.markStateDirty();
    deps.setDim(dim);
  }
}
