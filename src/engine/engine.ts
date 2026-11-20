import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ALL_LAYERS, type Layer, type Manifest, type Structure } from '../../tools/pipeline/types.ts';
import { BatchStore } from './batches.ts';
import { decodeGid } from './ids.ts';
import { HighlightController } from './highlight.ts';
import { Picker } from './picking.ts';
import { buildPostFx } from './postfx.ts';
import { FrameStats } from './stats.ts';
import { LayerState } from './layers.ts';
import { ChunkLoader, type LayerProgress } from './loader.ts';
import { MaterialFactory, STATE_WIDTH } from './materials.ts';
import type { ViewMode } from './modes.ts';
import { StructureRegistry } from './registry.ts';
import { createRenderer, type Backend } from './renderer.ts';
import { createEnvironment } from './environment.ts';
import { applyThemeUniforms, createThemeUniforms } from './theme-uniforms.ts';
import { DEFAULT_THEME, THEMES, type ThemeId } from './themes.ts';

export interface EngineStats {
  backend: Backend;
  fps: number;
  avgMs: number;
  p95Ms: number;
  /** Tempo médio da leitura de detecção, em ms. */
  pickMs: number;
  drawCalls: number;
  triangles: number;
  structures: number;
  /** Resolução real de renderização (com superamostragem). */
  renderSize: [number, number];
  loadedChunks: number;
  totalChunks: number;
}

export interface Engine {
  readonly backend: Backend;
  readonly registry: StructureRegistry;
  readonly layers: LayerState;
  /** Liga/desliga uma camada (carrega sob demanda na primeira vez). */
  setLayer(layer: Layer, on: boolean): void;
  layerProgress(layer: Layer): LayerProgress;
  /** Avisa quando o progresso de carga muda. Devolve a função para cancelar. */
  onProgress(cb: () => void): () => void;
  /** Opacidade de uma camada (abaixo de 0,5 o mouse a atravessa). */
  setLayerOpacity(layer: Layer, opacity: number): void;
  /** Avisa quando a estrutura sob o cursor muda (null = nenhuma). */
  onHover(cb: (s: Structure | null) => void): () => void;
  /** Destaca um conjunto de estruturas (grupos incluem todas as malhas descendentes). Vazio = limpar. */
  highlight(ids: string[]): void;
  readonly theme: ThemeId;
  setTheme(id: ThemeId): void;
  onTheme(cb: (id: ThemeId) => void): () => void;
  readonly mode: ViewMode;
  setMode(mode: ViewMode): void;
  onMode(cb: (mode: ViewMode) => void): () => void;
  stats(): EngineStats;
  dispose(): void;
}

export interface AtlasTestHook {
  backend: Backend;
  structureCount: number;
  loadedChunks: number;
  totalChunks: number;
  errors: string[];
  /** id da estrutura em hover, ou null. */
  hovered: string | null;
  whenIdle(): Promise<void>;
  /** Detecta em coordenadas CSS da janela (espera o próximo quadro). */
  pickAt(cssX: number, cssY: number): Promise<string | null>;
  /** Projeção em CSS de um ponto da bbox da estrutura (fy: 0 = base, 1 = topo). */
  screenOf(id: string, fy?: number): [number, number];
  layerOf(id: string): Layer | null;
  displayOf(id: string): string;
  /** Fator de escala atual da instância em relação à matriz base. */
  scaleOf(id: string): number;
  setLayerOpacity(layer: Layer, opacity: number): void;
  setLayer(layer: Layer, on: boolean): void;
  stats(): EngineStats;
  /**
   * Benchmark: pausa o laço, gira a câmera 360° em `frames` quadros esperando a GPU terminar cada um
   * (só WebGPU mede a GPU de verdade) e devolve os tempos.
   */
  bench(frames: number): Promise<{ avgMs: number; p95Ms: number; fps: number; frames: number }>;
  /** Posiciona a câmera em órbita horizontal (graus; 0 = frente). */
  orbitTo(degrees: number): void;
  theme: ThemeId;
  setTheme(id: ThemeId): void;
  setShadows(on: boolean): void;
  setVariation(on: boolean): void;
  setAO(on: boolean): void;
  /** Força o recálculo da sombra (os testes conferem que isso não muda a imagem). */
  refreshShadows(): void;
  mode: ViewMode;
  setMode(mode: ViewMode): void;
  /** Enquadra um ponto: alvo (m), distância (m) e ângulo horizontal (graus; 0 = frente). */
  view(target: [number, number, number], distance: number, degrees?: number): void;
}

declare global {
  interface Window {
    __atlas?: AtlasTestHook;
  }
}

const TARGET = new THREE.Vector3(0, 0.87, 0);
const DISTANCE = 3.2;
/** A câmera fica um pouco acima do centro, para a plataforma aparecer. */
const CAMERA_Y = 1.0;

export async function createEngine(canvas: HTMLCanvasElement, opts: { forceWebGL?: boolean; theme?: ThemeId } = {}): Promise<Engine> {
  const [manifest, structures] = await Promise.all([
    fetch('/data/manifest.json').then((r) => r.json() as Promise<Manifest>),
    fetch('/data/structures.json').then((r) => r.json() as Promise<Structure[]>),
  ]);
  const registry = new StructureRegistry(structures);
  const layers = new LayerState(manifest);
  const ctx = await createRenderer(canvas, opts);
  const { scene, camera, renderer } = ctx;
  const U = createThemeUniforms();
  let themeId: ThemeId = opts.theme ?? DEFAULT_THEME;
  applyThemeUniforms(U, THEMES[themeId]);
  const env = createEnvironment(ctx, U);
  env.apply(THEMES[themeId]);

  ctx.pipeline.outputColorTransform = false; // tom e espaço de cor são aplicados dentro do pós (antes do FXAA)
  const post = buildPostFx(ctx.scenePass, camera, U);
  ctx.pipeline.outputNode = post.node;
  const applyPostTheme = () => {
    post.bloomPass.strength.value = THEMES[themeId].bloom.strength;
    post.bloomPass.radius.value = THEMES[themeId].bloom.radius;
    post.outlinePx.value = 2 * renderer.getPixelRatio();
  };
  applyPostTheme();

  camera.position.set(TARGET.x, CAMERA_Y, DISTANCE);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.enableDamping = true;
  controls.update();

  const rows = Math.ceil((registry.count + 1) / STATE_WIDTH);
  const state = new Uint8Array(STATE_WIDTH * rows);
  const stateTexture = new THREE.DataTexture(state, STATE_WIDTH, rows, THREE.RedFormat, THREE.UnsignedByteType);
  stateTexture.needsUpdate = true;
  const dim = uniform(0);
  const materials = new MaterialFactory({ stateTexture, dim, theme: U });
  const store = new BatchStore(scene, materials, registry, (batch) => env.setShadowFlags(batch));
  /** Opacidade de camada: muda o material e quem projeta/recebe sombra. */
  const setLayerOpacity = (layer: Layer, opacity: number) => {
    materials.setLayerOpacity(layer, opacity);
    for (const batch of store.all) env.setShadowFlags(batch);
    env.invalidateShadows();
  };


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

  const frameStats = new FrameStats();
  const pickStats = new FrameStats();
  renderer.info.autoReset = false; // zeramos por quadro: o pipeline faz várias passadas
  let lastInfo = { drawCalls: 0, triangles: 0 };

  // ── Detecção sob o cursor ─────────────────────────────────────────────
  const rt = ctx.scenePass.renderTarget as THREE.RenderTarget;
  const readGid = async (px: number, py: number): Promise<number> => {
    if (px < 0 || py < 0 || px >= rt.width || py >= rt.height) return 0;
    const y = ctx.backend === 'webgl2' ? rt.height - 1 - py : py; // WebGL lê de baixo para cima
    const t0 = performance.now();
    const d = (await renderer.readRenderTargetPixelsAsync(rt, px, y, 1, 1, rt.textures.indexOf(ctx.idTexture))) as ArrayLike<number>;
    pickStats.push(performance.now() - t0);
    const k = d instanceof Uint8Array ? 1 : 255;
    return decodeGid(d[0]! * k, d[1]! * k);
  };
  /** CSS da janela → pixel do alvo de id. */
  const toTarget = (cssX: number, cssY: number): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [Math.floor(((cssX - r.left) / r.width) * rt.width), Math.floor(((cssY - r.top) / r.height) * rt.height)];
  };

  const highlight = new HighlightController({
    bboxOf: (gids) => registry.bboxOf(gids),
    state,
    markStateDirty: () => {
      stateTexture.needsUpdate = true;
    },
    setMatrix: (gid, m) => store.setMatrix(gid, m),
    baseMatrix: (gid) => store.baseMatrix(gid),
    isLoaded: (gid) => store.isLoaded(gid),
    setDim: (v) => {
      dim.value = v;
    },
  });

  const picker = new Picker(readGid);
  const hoverListeners = new Set<(s: Structure | null) => void>();
  let hoveredGid = 0;
  const setHovered = (gid: number) => {
    const s = registry.get(gid);
    const next = s && layers.isOn(s.layer) ? gid : 0;
    if (next === hoveredGid) return;
    hoveredGid = next;
    highlight.setTarget(next ? [next] : []); // por peça; partes reconhecíveis (conjuntos) vêm no Plano 4
    for (const cb of [...hoverListeners]) cb(registry.get(next) ?? null);
  };
  picker.onResult(setHovered);

  /** Última posição do cursor sobre o canvas (CSS), ou null se estiver fora. */
  let pointer: [number, number] | null = null;
  const repick = () => {
    if (pointer) picker.request(...toTarget(...pointer));
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.buttons !== 0) return; // arrastando a câmera: não detecta
    pointer = [e.clientX, e.clientY];
    repick();
  };
  const onPointerLeave = () => {
    pointer = null;
    picker.cancel();
  };
  // com o mouse parado, o que está sob ele muda quando a câmera se move ou um bloco termina de carregar
  controls.addEventListener('change', repick);
  loader.onProgress(repick);
  loader.onProgress(() => env.invalidateShadows());
  layers.onChange(() => env.invalidateShadows());
  // camada desligada: o que estava em destaque nela some, e o que ficou sob o cursor é detectado de novo
  layers.onChange((layer, on) => {
    if (!on && registry.get(hoveredGid)?.layer === layer) setHovered(0);
    repick();
  });
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointerdown', onPointerLeave);

  const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  const _v = new THREE.Vector3();
  const _size = new THREE.Vector2();

  const activeLayers = () => ALL_LAYERS.filter((l) => layers.isOn(l));
  const hook = {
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
    get hovered() {
      return registry.get(hoveredGid)?.id ?? null;
    },
    whenIdle: () => loader.whenIdle(),
    pickAt: async (cssX, cssY) => {
      await nextFrame();
      await nextFrame();
      return registry.get(await readGid(...toTarget(cssX, cssY)))?.id ?? null;
    },
    screenOf: (id, fy = 0.5) => {
      const b = registry.byId(id)!.bbox!;
      _v.set((b[0][0] + b[1][0]) / 2, b[0][1] + (b[1][1] - b[0][1]) * fy, (b[0][2] + b[1][2]) / 2).project(camera);
      const r = canvas.getBoundingClientRect();
      return [r.left + (_v.x * 0.5 + 0.5) * r.width, r.top + (1 - (_v.y * 0.5 + 0.5)) * r.height];
    },
    layerOf: (id) => registry.byId(id)?.layer ?? null,
    displayOf: (id) => registry.byId(id)?.display ?? '',
    scaleOf: (id) => store.currentMatrix(registry.gidOf(id))[0]! / store.baseMatrix(registry.gidOf(id))[0]!,
    setLayerOpacity,
    setLayer: (layer: Layer, on: boolean) => layers.set(layer, on),
  } as AtlasTestHook;
  window.__atlas = hook;
  loader.start();

  const onResize = () => {
    ctx.resize();
    applyPostTheme();
  };
  window.addEventListener('resize', onResize);
  let wasHighlighting = false;
  const renderFrame = (dt: number) => {
    controls.update();
    highlight.update(dt);
    // peças em destaque mudam de tamanho: a sombra acompanha (e mais um quadro depois que tudo volta ao lugar)
    if (highlight.active || wasHighlighting) env.invalidateShadows();
    wasHighlighting = highlight.active;
    renderer.info.reset();
    ctx.render();
    lastInfo = { drawCalls: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles };
  };
  let last = performance.now();
  const loop = () => {
    const now = performance.now();
    const elapsed = now - last;
    last = now;
    frameStats.push(elapsed);
    renderFrame(Math.min(100, elapsed));
    picker.update();
  };
  renderer.setAnimationLoop(loop);

  const stats = (): EngineStats => ({
    backend: ctx.backend,
    fps: frameStats.fps,
    avgMs: frameStats.avgMs,
    p95Ms: frameStats.p95Ms,
    pickMs: pickStats.avgMs,
    drawCalls: lastInfo.drawCalls,
    triangles: lastInfo.triangles,
    structures: store.loadedCount,
    renderSize: renderer.getDrawingBufferSize(_size).toArray() as [number, number],
    loadedChunks: hook.loadedChunks,
    totalChunks: hook.totalChunks,
  });
  hook.stats = stats;
  hook.orbitTo = (degrees) => {
    const a = (degrees * Math.PI) / 180;
    camera.position.set(TARGET.x + Math.sin(a) * DISTANCE, CAMERA_Y, TARGET.z + Math.cos(a) * DISTANCE);
  };

  const themeListeners = new Set<(id: ThemeId) => void>();
  const setTheme = (id: ThemeId) => {
    if (id === themeId) return;
    themeId = id;
    applyThemeUniforms(U, THEMES[id]);
    env.apply(THEMES[id]);
    applyPostTheme();
    for (const cb of [...themeListeners]) cb(id);
  };
  Object.defineProperty(hook, 'theme', { get: () => themeId });
  hook.setTheme = setTheme;
  hook.setShadows = (on) => env.setShadows(on);
  hook.view = (target, distance, degrees = 0) => {
    const a = (degrees * Math.PI) / 180;
    controls.target.set(...target);
    camera.position.set(target[0] + Math.sin(a) * distance, target[1] + distance * 0.06, target[2] + Math.cos(a) * distance);
    controls.update();
  };
  let viewMode: ViewMode = 'realista';
  const modeListeners = new Set<(mode: ViewMode) => void>();
  const setMode = (mode: ViewMode) => {
    if (mode === viewMode) return;
    viewMode = mode;
    materials.setMode(mode);
    for (const batch of store.all) env.setShadowFlags(batch);
    env.invalidateShadows();
    for (const cb of [...modeListeners]) cb(mode);
  };
  Object.defineProperty(hook, 'mode', { get: () => viewMode });
  hook.setMode = setMode;
  hook.refreshShadows = () => env.invalidateShadows();
  hook.setAO = (on) => {
    post.aoStrength.value = on ? 1 : 0;
  };
  hook.setVariation = (on) => {
    U.variationK.value = on ? 1 : 0;
  };
  hook.bench = async (frames) => {
    const device = (renderer.backend as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device;
    const gpuDone = () => (device ? device.queue.onSubmittedWorkDone() : nextFrame());
    renderer.setAnimationLoop(null);
    const bench = new FrameStats();
    const times: number[] = [];
    try {
      for (let i = 0; i < frames + 10; i++) {
        const angle = (i / frames) * Math.PI * 2;
        camera.position.set(TARGET.x + Math.sin(angle) * DISTANCE, CAMERA_Y, TARGET.z + Math.cos(angle) * DISTANCE);
        const t0 = performance.now();
        renderFrame(16);
        await gpuDone();
        if (i >= 10) times.push(performance.now() - t0); // 10 quadros de aquecimento
      }
    } finally {
      camera.position.set(TARGET.x, CAMERA_Y, DISTANCE);
      last = performance.now();
      renderer.setAnimationLoop(loop);
    }
    times.sort((a, b) => a - b);
    for (const t of times) bench.push(t);
    const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
    return { avgMs, p95Ms: times[Math.ceil(times.length * 0.95) - 1]!, fps: 1000 / avgMs, frames: times.length };
  };

  return {
    backend: ctx.backend,
    registry,
    layers,
    setLayer: (layer, on) => layers.set(layer, on),
    layerProgress: (layer) => loader.progress(layer),
    onProgress: (cb) => loader.onProgress(cb),
    setLayerOpacity,
    highlight: (ids) => highlight.setTarget(ids.flatMap((id) => registry.meshGidsOf(id))),
    stats,
    get theme() {
      return themeId;
    },
    setTheme,
    get mode() {
      return viewMode;
    },
    setMode,
    onMode: (cb) => {
      modeListeners.add(cb);
      return () => modeListeners.delete(cb);
    },
    onTheme: (cb) => {
      themeListeners.add(cb);
      return () => themeListeners.delete(cb);
    },
    onHover: (cb) => {
      hoverListeners.add(cb);
      return () => hoverListeners.delete(cb);
    },
    dispose: () => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerdown', onPointerLeave);
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    },
  };
}
