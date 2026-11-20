import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ALL_LAYERS, type Layer, type Manifest, type Structure } from '../../tools/pipeline/types.ts';
import { BatchStore } from './batches.ts';
import { LayerState } from './layers.ts';
import { ChunkLoader, type LayerProgress } from './loader.ts';
import { MaterialFactory, STATE_WIDTH } from './materials.ts';
import { StructureRegistry } from './registry.ts';
import { createRenderer, type Backend } from './renderer.ts';

export interface Engine {
  readonly backend: Backend;
  readonly registry: StructureRegistry;
  readonly layers: LayerState;
  /** Liga/desliga uma camada (carrega sob demanda na primeira vez). */
  setLayer(layer: Layer, on: boolean): void;
  layerProgress(layer: Layer): LayerProgress;
  /** Avisa quando o progresso de carga muda. Devolve a função para cancelar. */
  onProgress(cb: () => void): () => void;
  dispose(): void;
}

export interface AtlasTestHook {
  backend: Backend;
  structureCount: number;
  loadedChunks: number;
  totalChunks: number;
  errors: string[];
  whenIdle(): Promise<void>;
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

  const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const fetchChunk = async (file: string): Promise<THREE.Mesh[]> => {
    const gltf = await gltfLoader.loadAsync(`/models/${file}`);
    gltf.scene.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    gltf.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    return meshes;
  };

  const loader = new ChunkLoader<THREE.Mesh>({
    layers,
    manifest,
    fetchChunk,
    addChunk: (chunk, layer, meshes) => store.addChunk(chunk, layer, meshes),
  });
  for (const layer of ALL_LAYERS) store.setLayerVisible(layer, layers.isOn(layer));
  layers.onChange((layer, on) => store.setLayerVisible(layer, on));

  const activeLayers = () => ALL_LAYERS.filter((l) => layers.isOn(l));
  const hook: AtlasTestHook = {
    backend: ctx.backend,
    get structureCount() {
      return store.loadedCount;
    },
    get loadedChunks() {
      return activeLayers().reduce((n, l) => n + loader.progress(l).loaded, 0);
    },
    get totalChunks() {
      return activeLayers().reduce((n, l) => n + loader.progress(l).total, 0);
    },
    get errors() {
      return ALL_LAYERS.map((l) => loader.progress(l).error).filter((e): e is string => !!e);
    },
    whenIdle: () => loader.whenIdle(),
  };
  window.__atlas = hook;
  loader.start();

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
    setLayer: (layer, on) => layers.set(layer, on),
    layerProgress: (layer) => loader.progress(layer),
    onProgress: (cb) => loader.onProgress(cb),
    dispose: () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    },
  };
}
