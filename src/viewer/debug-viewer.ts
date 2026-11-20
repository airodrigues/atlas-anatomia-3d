/**
 * Visualizador de validação do Plano 1: carrega todos os chunks LOD0 com cores lisas por tecido.
 * Provisório — o motor definitivo (WebGPU, BatchedMesh, GPU picking) vem no Plano 2.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Layer, Manifest, Structure, Tissue } from '../../tools/pipeline/types.ts';
import { DEFAULT_LAYER_STATE, SKIN_OPACITY, tissueColor } from '../engine/tissue-colors.ts';

export type View = 'front' | 'side' | 'back';

export interface DebugViewer {
  structureCount: number;
  setLayerVisible(layer: Layer, visible: boolean): void;
  setView(view: View): void;
  onHover(cb: (s: Structure | null) => void): void;
}

declare global {
  interface Window {
    __atlas?: { structureCount: number; loadedChunks: number; totalChunks: number; setView?: (v: View) => void };
  }
}

const TARGET = new THREE.Vector3(0, 0.88, 0);
const DISTANCE = 2.9;

function materialFor(tissue: Tissue, layer: Layer, cache: Map<string, THREE.Material>): THREE.Material {
  const key = `${tissue}|${layer === 'skin'}`;
  let m = cache.get(key);
  if (!m) {
    const skin = layer === 'skin' && tissue === 'skin';
    m = new THREE.MeshStandardMaterial({
      color: tissueColor(tissue),
      roughness: 0.55,
      metalness: 0,
      transparent: skin,
      opacity: skin ? SKIN_OPACITY : 1,
      depthWrite: !skin,
      side: skin ? THREE.FrontSide : THREE.DoubleSide,
    });
    cache.set(key, m);
  }
  return m;
}

export async function startDebugViewer(
  canvas: HTMLCanvasElement,
  onProgress: (loaded: number, total: number) => void = () => {},
): Promise<DebugViewer> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05090f);
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x1a1410, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(1.5, 2.5, 2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x3de8ff, 1.2);
  rim.position.set(-2, 1.5, -2);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(35, canvas.clientWidth / canvas.clientHeight, 0.01, 50);
  camera.position.set(0, TARGET.y, DISTANCE);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.enableDamping = true;
  controls.update();

  const [manifest, structures] = await Promise.all([
    fetch('/data/manifest.json').then((r) => r.json() as Promise<Manifest>),
    fetch('/data/structures.json').then((r) => r.json() as Promise<Structure[]>),
  ]);
  const byId = new Map(structures.map((s) => [s.id, s]));
  const layerGroups = new Map<Layer, THREE.Group>();
  const groupFor = (layer: Layer) => {
    let g = layerGroups.get(layer);
    if (!g) {
      g = new THREE.Group();
      g.name = layer;
      g.visible = DEFAULT_LAYER_STATE[layer];
      layerGroups.set(layer, g);
      scene.add(g);
    }
    return g;
  };

  const status = { structureCount: 0, loadedChunks: 0, totalChunks: manifest.chunks.length };
  window.__atlas = status;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const materials = new Map<string, THREE.Material>();
  const pickable: THREE.Mesh[] = [];

  await Promise.all(
    manifest.chunks.map(async (chunk) => {
      const lod0 = chunk.lods.find((l) => l.lod === 0)!;
      const gltf = await loader.loadAsync(`/models/${lod0.file}`);
      const meshes: THREE.Mesh[] = [];
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
      });
      for (const mesh of meshes) {
        const id = (mesh.userData as { id?: string }).id ?? mesh.name;
        const s = byId.get(id);
        if (!s) continue;
        mesh.material = materialFor(s.tissue, s.layer, materials);
        mesh.userData.structure = s;
        groupFor(s.layer).add(mesh);
        if (!(s.layer === 'skin' && s.tissue === 'skin')) pickable.push(mesh);
        status.structureCount++;
      }
      status.loadedChunks++;
      onProgress(status.loadedChunks, status.totalChunks);
    }),
  );

  // Hover provisório por raycast (o Plano 2 troca por GPU picking)
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let hoverCb: (s: Structure | null) => void = () => {};
  let pointerDirty = false;
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    pointerDirty = true;
  });

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);

  renderer.setAnimationLoop(() => {
    controls.update();
    if (pointerDirty) {
      pointerDirty = false;
      raycaster.setFromCamera(pointer, camera);
      const visible = pickable.filter((m) => m.parent?.visible);
      const hit = raycaster.intersectObjects(visible, false)[0];
      hoverCb(hit ? (hit.object.userData.structure as Structure) : null);
    }
    renderer.render(scene, camera);
  });

  const setView = (view: View) => {
    const dir = view === 'front' ? new THREE.Vector3(0, 0, 1) : view === 'back' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0);
    camera.position.copy(TARGET).addScaledVector(dir, DISTANCE);
    controls.target.copy(TARGET);
    controls.update();
  };
  window.__atlas.setView = setView;

  return {
    structureCount: status.structureCount,
    setLayerVisible: (layer, visible) => {
      groupFor(layer).visible = visible;
    },
    setView,
    onHover: (cb) => {
      hoverCb = cb;
    },
  };
}
