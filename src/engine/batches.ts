import * as THREE from 'three/webgpu';
import type { Layer, Tissue } from '../../tools/pipeline/types.ts';
import type { MaterialFactory } from './materials.ts';
import type { StructureRegistry } from './registry.ts';

interface Slot {
  batch: THREE.BatchedMesh;
  instance: number;
  base: Float32Array;
}

const _m = new THREE.Matrix4();

/**
 * Um BatchedMesh por (chunk × material). Dentro de cada lote, `userData.idBase + instanceId = gid`
 * (o registro garante que os gids de um chunk+tecido são contíguos).
 */
export class BatchStore {
  private readonly slots = new Map<number, Slot>();
  private readonly byLayer = new Map<Layer, THREE.BatchedMesh[]>();
  private readonly chunks = new Set<string>();
  private readonly layerVisible = new Map<Layer, boolean>();
  /** Lotes usando a versão dos materiais com a janela de corte. */
  private cut = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly materials: MaterialFactory,
    private readonly registry: StructureRegistry,
    /** Chamado para cada lote novo (ex.: marcar sombras). */
    private readonly onBatch: (batch: THREE.BatchedMesh) => void = () => {},
  ) {}

  /** Todos os lotes já criados. */
  get all(): THREE.BatchedMesh[] {
    return [...this.byLayer.values()].flat();
  }

  get loadedCount(): number {
    return this.slots.size;
  }

  has(chunk: string): boolean {
    return this.chunks.has(chunk);
  }

  isLoaded(gid: number): boolean {
    return this.slots.has(gid);
  }

  /** `meshes`: malhas do GLB do chunk, com `userData.id` (ou `name`) = id da estrutura e matrixWorld atualizada. */
  addChunk(chunk: string, layer: Layer, meshes: THREE.Mesh[]): void {
    if (this.chunks.has(chunk)) return;
    this.chunks.add(chunk);

    const byTissue = new Map<Tissue, { gid: number; mesh: THREE.Mesh }[]>();
    for (const mesh of meshes) {
      const id = (mesh.userData as { id?: string }).id ?? mesh.name;
      const gid = this.registry.gidOf(id);
      const s = this.registry.get(gid);
      if (!s) continue;
      byTissue.set(s.tissue, [...(byTissue.get(s.tissue) ?? []), { gid, mesh }]);
    }

    for (const [tissue, list] of byTissue) {
      list.sort((a, b) => a.gid - b.gid);
      // faixas contíguas de gid (normalmente uma só por tecido)
      let start = 0;
      for (let i = 1; i <= list.length; i++) {
        if (i < list.length && list[i]!.gid === list[i - 1]!.gid + 1) continue;
        this.addBatch(layer, tissue, list.slice(start, i));
        start = i;
      }
    }
  }

  private addBatch(layer: Layer, tissue: Tissue, run: { gid: number; mesh: THREE.Mesh }[]): void {
    let vertices = 0;
    let indices = 0;
    for (const { mesh } of run) {
      vertices += mesh.geometry.attributes.position!.count;
      indices += mesh.geometry.index!.count;
    }
    const batch = new THREE.BatchedMesh(run.length, vertices, indices, this.materials.get(layer, tissue, this.cut));
    batch.name = `${layer}|${tissue}|${run[0]!.gid}`;
    batch.userData.layer = layer;
    batch.userData.tissue = tissue;
    batch.perObjectFrustumCulled = true;
    batch.sortObjects = false;
    batch.frustumCulled = false; // o descarte fino é por instância
    batch.userData.idBase = run[0]!.gid;
    batch.visible = this.layerVisible.get(layer) ?? true;

    for (const { gid, mesh } of run) {
      const instance = batch.addInstance(batch.addGeometry(mesh.geometry));
      batch.setMatrixAt(instance, mesh.matrixWorld);
      this.slots.set(gid, { batch, instance, base: new Float32Array(mesh.matrixWorld.elements) });
    }
    this.byLayer.set(layer, [...(this.byLayer.get(layer) ?? []), batch]);
    this.scene.add(batch);
    this.onBatch(batch);
  }

  /** Troca todos os lotes para a versão dos materiais com (ou sem) a janela de corte. */
  setCut(on: boolean): void {
    if (on === this.cut) return;
    this.cut = on;
    for (const b of this.all) b.material = this.materials.get(b.userData.layer as Layer, b.userData.tissue as Tissue, on);
  }

  setLayerVisible(layer: Layer, on: boolean): void {
    this.layerVisible.set(layer, on);
    for (const b of this.byLayer.get(layer) ?? []) b.visible = on;
  }

  /** Mostra/esconde uma peça dentro do seu lote. */
  setVisible(gid: number, on: boolean): void {
    const slot = this.slots.get(gid);
    if (slot) slot.batch.setVisibleAt(slot.instance, on);
  }

  baseMatrix(gid: number): Float32Array {
    return this.slots.get(gid)!.base;
  }

  /** Matriz atual da instância (para testes/inspeção). */
  currentMatrix(gid: number): number[] {
    const slot = this.slots.get(gid)!;
    slot.batch.getMatrixAt(slot.instance, _m);
    return _m.toArray();
  }

  setMatrix(gid: number, elements: ArrayLike<number>): void {
    const slot = this.slots.get(gid);
    if (slot) slot.batch.setMatrixAt(slot.instance, _m.fromArray(elements as number[]));
  }
}
