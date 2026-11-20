import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Layer, Manifest, Structure } from '../../tools/pipeline/types.ts';
import { BatchStore } from './batches.ts';
import { LayerState } from './layers.ts';
import { MaterialFactory, STATE_WIDTH } from './materials.ts';
import { StructureRegistry } from './registry.ts';
import { createRenderer, type Backend } from './renderer.ts';

export interface Engine {
  readonly backend: Backend;
  readonly registry: StructureRegistry;
  readonly layers: LayerState;
  dispose(): void;
}

export interface AtlasTestHook {
  backend: Backend;
  structureCount: number;
  loadedChunks: number;
  totalChunks: number;
  errors: string[];
}

declare global {
  interface Window {
    __atlas?: AtlasTestHook;
  }
}

const TARGET = new THREE.Vector3(0, 0.88, 0);
const DISTANCE = 2.9;

export async function createEngine(canvas: HTMLCanvasElement, opts: { forceWebGL?: boolean } = {}): Promise<Engine> {
  const [manifest, structures] = await Promise.all([
    fetch('/data/manifest.json').then((r) => r.json() as Promise<Manifest>),
    fetch('/data/structures.json').then((r) => r.json() as Promise<Structure[]>),
  ]);
  const registry = new StructureRegistry(structures);
  const layers = new LayerState(manifest);
  const ctx = await createRenderer(canvas, opts);
  const { scene, camera, renderer } = ctx;

  // Luz provisória (o visual definitivo é do Plano 3)
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x1a1410, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(1.5, 2.5, 2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x3de8ff, 1.2);
  rim.position.set(-2, 1.5, -2);
  scene.add(rim);

  camera.position.set(TARGET.x, TARGET.y, DISTANCE);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.enableDamping = true;
  controls.update();

  const rows = Math.ceil((registry.count + 1) / STATE_WIDTH);
  const state = new Uint8Array(STATE_WIDTH * rows);
  const stateTexture = new THREE.DataTexture(state, STATE_WIDTH, rows, THREE.RedFormat, THREE.UnsignedByteType);
  stateTexture.needsUpdate = true;
  const dim = uniform(0);
  const materials = new MaterialFactory({ stateTexture, dim });
  const store = new BatchStore(scene, materials, registry);

  const hook: AtlasTestHook = { backend: ctx.backend, structureCount: 0, loadedChunks: 0, totalChunks: 0, errors: [] };
  window.__atlas = hook;

  const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const fileOf = new Map(manifest.chunks.map((c) => [c.name, { file: c.lods.find((l) => l.lod === 0)!.file, layer: c.layer }]));
  const fetchChunk = async (file: string): Promise<THREE.Mesh[]> => {
    const gltf = await gltfLoader.loadAsync(`/models/${file}`);
    gltf.scene.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    gltf.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    return meshes;
  };

  const pending = layers.pendingChunks(new Set());
  hook.totalChunks = pending.length;
  await Promise.all(
    pending.map(async (chunk) => {
      const { file, layer } = fileOf.get(chunk)!;
      try {
        store.addChunk(chunk, layer as Layer, await fetchChunk(file));
      } catch (e) {
        hook.errors.push(`${chunk}: ${(e as Error).message}`);
      }
      hook.loadedChunks++;
      hook.structureCount = store.loadedCount;
    }),
  );

  const onResize = () => ctx.resize();
  window.addEventListener('resize', onResize);
  renderer.setAnimationLoop(() => {
    controls.update();
    ctx.render();
  });

  return {
    backend: ctx.backend,
    registry,
    layers,
    dispose: () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    },
  };
}
