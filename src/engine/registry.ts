import type { BBox, Layer, Sex, Structure, Vec3 } from '../../tools/pipeline/types.ts';
import { MAX_GID } from './ids.ts';

/** Liga ids de texto a gids numéricos (só malhas; grupos não têm gid) e responde perguntas de hierarquia. */
export class StructureRegistry {
  private readonly byGid: (Structure | undefined)[] = [undefined];
  private readonly gidById = new Map<string, number>();
  private readonly all = new Map<string, Structure>();
  private readonly inBodyMemo = new Map<string, boolean>();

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
   * `body`: só as peças que existem nesse corpo.
   */
  meshGidsOf(id: string, opts: { stopAtMesh?: boolean; body?: Sex } = {}): number[] {
    const out: number[] = [];
    const walk = (sid: string) => {
      const s = this.all.get(sid);
      if (!s) return;
      if (opts.body && s.sex && s.sex !== opts.body) return;
      const gid = this.gidById.get(sid);
      if (gid) out.push(gid);
      if (gid && opts.stopAtMesh) return;
      for (const c of s.children) walk(c);
    };
    walk(id);
    return out;
  }

  /**
   * A estrutura existe neste corpo? Não, se for de outro corpo; e também não, se for um grupo
   * em que nada do que está dentro existe neste corpo.
   */
  inBody(id: string, body: Sex): boolean {
    const key = `${body}|${id}`;
    const memo = this.inBodyMemo.get(key);
    if (memo !== undefined) return memo;
    const s = this.all.get(id);
    let result: boolean;
    if (!s || (s.sex && s.sex !== body)) result = false;
    else if (!s.isGroup) result = true;
    else result = s.children.some((c) => this.inBody(c, body));
    this.inBodyMemo.set(key, result);
    return result;
  }

  /** Malhas que não existem neste corpo (para esconder). */
  gidsOutside(body: Sex): number[] {
    const out: number[] = [];
    for (let g = 1; g < this.byGid.length; g++) {
      const sex = this.byGid[g]!.sex;
      if (sex && sex !== body) out.push(g);
    }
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
