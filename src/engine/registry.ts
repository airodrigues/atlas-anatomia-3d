import type { BBox, Layer, Structure, Vec3 } from '../../tools/pipeline/types.ts';
import { MAX_GID } from './ids.ts';

/** Liga ids de texto a gids numéricos (só malhas; grupos não têm gid) e responde perguntas de hierarquia. */
export class StructureRegistry {
  private readonly byGid: (Structure | undefined)[] = [undefined];
  private readonly gidById = new Map<string, number>();
  private readonly all = new Map<string, Structure>();

  constructor(structures: Structure[]) {
    // Agrupa por (chunk, tecido) — cada lote do motor vira uma faixa contígua de gids —
    // mantendo a ordem original dentro do grupo e a ordem de primeira aparição entre grupos.
    const groups = new Map<string, Structure[]>();
    for (const s of structures) {
      this.all.set(s.id, s);
      if (s.isGroup) continue;
      const key = `${s.chunk}|${s.tissue}`;
      const list = groups.get(key);
      if (list) list.push(s);
      else groups.set(key, [s]);
    }
    for (const list of groups.values()) {
      for (const s of list) {
        this.gidById.set(s.id, this.byGid.length);
        this.byGid.push(s);
      }
    }
    if (this.count > MAX_GID) throw new Error(`Estruturas demais para o alvo de id: ${this.count} > ${MAX_GID}`);
  }

  get count(): number {
    return this.byGid.length - 1;
  }

  gidOf(id: string): number {
    return this.gidById.get(id) ?? 0;
  }

  get(gid: number): Structure | undefined {
    return this.byGid[gid];
  }

  byId(id: string): Structure | undefined {
    return this.all.get(id);
  }

  /**
   * A própria estrutura (se for malha) mais as malhas descendentes.
   * `stopAtMesh`: não desce abaixo de uma malha (um tronco arterial sem os seus ramos).
   */
  meshGidsOf(id: string, opts: { stopAtMesh?: boolean } = {}): number[] {
    const out: number[] = [];
    const walk = (sid: string) => {
      const s = this.all.get(sid);
      if (!s) return;
      const gid = this.gidById.get(sid);
      if (gid) out.push(gid);
      if (gid && opts.stopAtMesh) return;
      for (const c of s.children) walk(c);
    };
    walk(id);
    return out;
  }

  gidsOfLayer(layer: Layer): number[] {
    const out: number[] = [];
    for (let g = 1; g < this.byGid.length; g++) if (this.byGid[g]!.layer === layer) out.push(g);
    return out;
  }

  bboxOf(gids: number[]): BBox | null {
    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    let any = false;
    for (const g of gids) {
      const b = this.byGid[g]?.bbox;
      if (!b) continue;
      any = true;
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i]!, b[0][i]!);
        max[i] = Math.max(max[i]!, b[1][i]!);
      }
    }
    return any ? [min, max] : null;
  }
}
