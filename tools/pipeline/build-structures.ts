import type { SystemId } from './config.ts';
import { classify } from './classify.ts';
import type { CollectionRef } from './layers-csv.ts';
import { licenseFor } from './licenses.ts';
import { parseName, slugify } from './names.ts';
import { sexOf } from './sex.ts';
import type { BBox, RawNode, Structure, Vec3 } from './types.ts';

const centerOf = (b: BBox): Vec3 => [0, 1, 2].map((i) => (b[0][i]! + b[1][i]!) / 2) as Vec3;

function unionBBox(boxes: BBox[]): BBox | null {
  if (boxes.length === 0) return null;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const b of boxes) for (let i = 0; i < 3; i++) {
    min[i] = Math.min(min[i]!, b[0][i]!);
    max[i] = Math.max(max[i]!, b[1][i]!);
  }
  return [min, max];
}

export function buildStructures(
  systems: { system: SystemId; nodes: RawNode[] }[],
  collections: Map<string, CollectionRef[]>,
): Structure[] {
  /** id → sistema que o reservou primeiro. */
  const used = new Map<string, SystemId>();
  const out: Structure[] = [];
  /** [filho, pai] entre sistemas (raízes femininas penduradas em estruturas que já existem). */
  const adoptions: [string, string][] = [];

  /**
   * Colisão entre sistemas → `<id>--<sistema>`; nome repetido no mesmo sistema
   * (ex.: várias áreas `Longissimus thoracis muscle.el`) → `<id>-2`, `<id>-3`…
   */
  const uniqueId = (wanted: string, system: SystemId): string => {
    const owner = used.get(wanted);
    const stem = owner === undefined || owner === system ? wanted : `${wanted}--${system}`;
    let id = stem;
    for (let n = 2; used.has(id); n++) id = `${stem}-${n}`;
    used.set(id, system);
    return id;
  };

  for (const { system, nodes } of systems) {
    const byKey = new Map(nodes.map((n) => [n.key, n]));
    const idByKey = new Map<string, string>();
    const local: Structure[] = [];

    const ancestryOf = (n: RawNode): string[] => {
      const chain: string[] = [];
      for (let p = n.parentKey ? byKey.get(n.parentKey) : undefined; p; p = p.parentKey ? byKey.get(p.parentKey) : undefined) {
        chain.push(parseName(p.key).base);
      }
      return chain;
    };

    for (const n of nodes) {
      const parsed = parseName(n.key);
      if (parsed.kind === 'label' || parsed.kind === 'cross-section') continue;
      const ancestry = ancestryOf(n);
      const { layer, tissue } = classify(system, parsed.base, ancestry, collections.get(parsed.rawName) ?? [], parsed.attachment);
      const id = uniqueId(slugify(parsed.base, parsed.side, parsed.attachmentTag), system);
      idByKey.set(n.key, id);
      if (n.parentId) adoptions.push([id, n.parentId]);
      const sex = sexOf(system, parsed.base, ancestry);
      local.push({
        id,
        sourceKey: n.key,
        rawName: parsed.rawName,
        display: parsed.display,
        base: parsed.base,
        system,
        layer,
        tissue,
        side: parsed.side,
        isVariant: parsed.isVariant,
        attachment: parsed.attachment,
        ...(sex ? { sex } : {}),
        isGroup: n.type === 'EMPTY',
        parent: null,
        children: [],
        bbox: n.bbox,
        center: n.bbox ? centerOf(n.bbox) : null,
        tris: n.tris,
        hasUV: n.hasUV,
        ...licenseFor(system, parsed.base, ancestry),
        chunk: '',
        lods: [],
      });
    }

    const byId = new Map(local.map((s) => [s.id, s]));
    for (const s of local) {
      const parentKey = byKey.get(s.sourceKey)?.parentKey;
      const parentId = parentKey ? idByKey.get(parentKey) : undefined;
      if (parentId) {
        s.parent = parentId;
        byId.get(parentId)!.children.push(s.id);
      }
    }

    // Grupos recebem a bbox da união dos descendentes (útil para enquadrar a câmera)
    const boxOf = (s: Structure): BBox | null => {
      if (!s.isGroup) return s.bbox;
      const b = unionBBox(s.children.map((c) => boxOf(byId.get(c)!)).filter((x): x is BBox => x !== null));
      s.bbox = b;
      s.center = b ? centerOf(b) : null;
      return b;
    };
    // Todos os grupos (inclusive os pendurados sob um mesh, como `Cheek.t`)
    for (const s of local) if (s.isGroup && !s.bbox) boxOf(s);

    out.push(...local);
  }

  const all = new Map(out.map((s) => [s.id, s]));
  for (const [childId, parentId] of adoptions) {
    const parent = all.get(parentId);
    if (!parent) throw new Error(`Estrutura "${parentId}" não existe para adotar "${childId}"`);
    all.get(childId)!.parent = parentId;
    parent.children.push(childId);
  }
  return out;
}
