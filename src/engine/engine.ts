import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ALL_LAYERS, type Layer, type Manifest, type Structure } from '../../tools/pipeline/types.ts';
import { BatchStore } from './batches.ts';
import { decodeGid } from './ids.ts';
import { HighlightController } from './highlight.ts';
import { ContentIndex, type ContentJson, type Info, type NameOrigin } from './content-index.ts';
import { Navigation } from './navigation.ts';
import { easeOutCubic } from './hover-math.ts';
import { cutWindowOf, heightRangeOf, shiftToHeight } from './camera-math.ts';
import { slugify } from '../../tools/pipeline/names.ts';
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

import { DEFAULT_BODY, type Body } from './body.ts';
import { HOME_VIEW } from './home-view.ts';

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
  /** Opacidade de uma camada (abaixo de 0,5 o mouse a atravessa); `null` volta ao padrão. */
  setLayerOpacity(layer: Layer, opacity: number | null): void;
  /** Avisa quando a estrutura sob o cursor muda (null = nenhuma). */
  onHover(cb: (s: Structure | null) => void): () => void;
  /** Destaca um conjunto de estruturas (grupos incluem todas as malhas descendentes). Vazio = limpar. */
  highlight(ids: string[]): void;
  /** Conteúdo de uma estrutura: ficha própria, ficha herdada e parte reconhecível. */
  info(id: string): Info;
  /** Estrutura dona da ficha de que esta peça herda o conteúdo (para abrir essa ficha); `null` se herda da reserva da camada. */
  relatedOwner(id: string): string | null;
  /** Nome a exibir, de onde ele vem e o nome técnico em inglês da fonte. */
  nameOf(id: string): { text: string; origem: NameOrigin; side: 'l' | 'r' | null; tecnico: string };
  /** Subpartes diretas (sem áreas de fixação). */
  subparts(id: string): string[];
  /** O que está um nível acima na hierarquia (no corpo escolhido), e se é um grupo; `null` no topo. */
  parentOf(id: string): { id: string; isGroup: boolean } | null;
  /** Altura (m) do ponto para onde a câmera olha; sobe e desce pelo corpo sem mudar ângulo nem zoom. */
  readonly cameraHeight: number;
  /** Faixa útil de altura: dos pés ao topo da cabeça. */
  readonly heightRange: [number, number];
  setCameraHeight(y: number): void;
  /** Volta à vista inicial (ou reenquadra a estrutura em foco). */
  resetView(): void;
  /** Sai do foco e põe a câmera na vista inicial, sem animação (a abertura entrega o atlas nessa vista). */
  snapHome(): void;
  /** Resolve quando os blocos das camadas ligadas chegaram. */
  whenLoaded(): Promise<void>;
  /** Resolve quando o que foi carregado já foi desenhado e a placa de vídeo terminou de preparar os materiais. */
  warmUp(): Promise<void>;
  /** Liga ou desliga o desenho. Desligado, o atlas fica parado e não gasta a placa de vídeo (a abertura toca por cima). */
  setRendering(on: boolean): void;
  readonly rendering: boolean;
  /** Avisa quando a câmera muda (para o controle de altura acompanhar). */
  onCamera(cb: (height: number) => void): () => void;
  focus(id: string): void;
  back(): void;
  home(): void;
  goTo(index: number): void;
  readonly focusPath: string[];
  onFocus(cb: (path: string[]) => void): () => void;
  readonly theme: ThemeId;
  setTheme(id: ThemeId): void;
  onTheme(cb: (id: ThemeId) => void): () => void;
  readonly mode: ViewMode;
  setMode(mode: ViewMode): void;
  onMode(cb: (mode: ViewMode) => void): () => void;
  /** Corpo mostrado: no feminino somem as peças masculinas e entram as femininas (baixadas na primeira vez). */
  readonly body: Body;
  setBody(body: Body): void;
  onBody(cb: (body: Body) => void): () => void;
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
  /** id da peça crua sob o cursor (sem subir para a parte reconhecível). */
  picked: string | null;
  focusPath: string[];
  focus(id: string): void;
  back(): void;
  home(): void;
  /** ids das malhas de uma estrutura que estão na tela. */
  piecesOf(id: string): string[];
  info(id: string): Info;
  /** Acende estruturas sem depender do mouse (medições e capturas). */
  highlight(ids: string[]): void;
  whenIdle(): Promise<void>;
  /** Falso enquanto os materiais com a janela de corte ainda estão sendo preparados (logo depois de uma carga). */
  warm: boolean;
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
  body: Body;
  setBody(body: Body): void;
  /** Enquadra um ponto: alvo (m), distância (m) e ângulo horizontal (graus; 0 = frente). */
  view(target: [number, number, number], distance: number, degrees?: number): void;
  /** Estado da câmera: alvo, posição e distância entre os dois. */
  camera(): { target: [number, number, number]; position: [number, number, number]; distance: number };
  heightRange: [number, number];
  setCameraHeight(y: number): void;
  resetView(): void;
  snapHome(): void;
  warmUp(): Promise<void>;
  rendering: boolean;
  setRendering(on: boolean): void;
  /** Quadros desenhados pelo laço desde o início (parado enquanto o desenho está desligado). */
  frames: number;
}

declare global {
  interface Window {
    __atlas?: AtlasTestHook;
  }
}

// a vista inicial mora em home-view.ts: a abertura usa os mesmos números para a figura humana pousar sobre o corpo
const TARGET = new THREE.Vector3(...HOME_VIEW.target);
const DISTANCE = HOME_VIEW.distance;
const CAMERA_Y = HOME_VIEW.cameraY;
/** Limites do zoom: nem atravessar a peça, nem perder o corpo de vista. */
const MIN_DISTANCE = 0.08;
const MAX_DISTANCE = 6;

export async function createEngine(canvas: HTMLCanvasElement, opts: { forceWebGL?: boolean; theme?: ThemeId; body?: Body } = {}): Promise<Engine> {
  const [manifest, structures, contentJson] = await Promise.all([
    fetch('/data/manifest.json').then((r) => r.json() as Promise<Manifest>),
    fetch('/data/structures.json').then((r) => r.json() as Promise<Structure[]>),
    fetch('/data/content.json').then((r) => r.json() as Promise<ContentJson>),
  ]);
  const registry = new StructureRegistry(structures);
  const layers = new LayerState(manifest, {}, opts.body ?? DEFAULT_BODY);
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
  // a roda aproxima o ponto sob o mouse (cabeça, pés, mão), não o centro do corpo
  controls.zoomToCursor = true;
  controls.minDistance = MIN_DISTANCE;
  controls.maxDistance = MAX_DISTANCE;
  controls.update();

  const rows = Math.ceil((registry.count + 1) / STATE_WIDTH);
  const state = new Uint8Array(STATE_WIDTH * rows);
  const stateTexture = new THREE.DataTexture(state, STATE_WIDTH, rows, THREE.RedFormat, THREE.UnsignedByteType);
  stateTexture.needsUpdate = true;
  const dim = uniform(0);
  const focusData = new Uint8Array(STATE_WIDTH * rows);
  const focusTexture = new THREE.DataTexture(focusData, STATE_WIDTH, rows, THREE.RedFormat, THREE.UnsignedByteType);
  focusTexture.needsUpdate = true;
  const focusK = uniform(0);
  const cut = { eye: uniform(new THREE.Vector3()), center: uniform(new THREE.Vector3()), radius: uniform(0) };
  const materials = new MaterialFactory({ stateTexture, dim, theme: U, focusTexture, focusK, cut });
  const store = new BatchStore(scene, materials, registry, (batch) => env.setShadowFlags(batch));
  /** Opacidade de camada (null = padrão): muda o material e quem projeta/recebe sombra. */
  let rewarm = () => {};
  const setLayerOpacity = (layer: Layer, opacity: number | null) => {
    if (opacity === null) materials.clearLayerOpacity(layer);
    else materials.setLayerOpacity(layer, opacity);
    for (const batch of store.all) env.setShadowFlags(batch);
    env.invalidateShadows();
    rewarm();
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
    addChunk: (chunk, layer, meshes) => {
      store.addChunk(chunk, layer, meshes);
      applyBody(); // o chunk pode trazer peças do outro corpo
    },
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
    boxOf: (gid) => registry.get(gid)?.bbox ?? null,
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

  const content = new ContentIndex(contentJson, (id) => {
    const s = registry.byId(id);
    return s ? slugify(s.base, null) : null;
  });
  const isInside = (id: string, ancestorId: string): boolean => {
    for (let x = registry.byId(id); x; x = x.parent ? registry.byId(x.parent) : undefined) if (x.id === ancestorId) return true;
    return false;
  };
  const nav = new Navigation({ landmarkOf: (id) => content.landmarkOf(id), isInside });

  const picker = new Picker(readGid);
  const hoverListeners = new Set<(s: Structure | null) => void>();
  /** Peça crua sob o cursor. */
  let pickedId: string | null = null;
  /** O que está em destaque: a parte reconhecível da peça (fora do foco) ou a própria peça (dentro dele). */
  let hoveredId: string | null = null;
  /** Peças-mãe escondidas para as subpartes aparecerem (ex.: fígado × segmentos). */
  const hiddenGids = new Set<number>();
  /** Peças que não existem no corpo escolhido: escondidas à parte das do foco, para o foco nunca as reexibir. */
  let body: Body = layers.body;
  const otherBody = new Set<number>(registry.gidsOutside(body));
  const sexedGids = [...registry.gidsOutside('f'), ...registry.gidsOutside('m')];
  const applyBody = () => {
    for (const g of sexedGids) store.setVisible(g, !otherBody.has(g) && !hiddenGids.has(g));
  };
  /** Malhas de uma estrutura que estão de fato na tela (camada ligada, bloco carregado, não escondidas). */
  const BRANCH_LAYERS: ReadonlySet<Layer> = new Set(['arteries', 'veins', 'nerves']); // filho de malha = ramo, não parte
  const visibleGids = (id: string): number[] =>
    registry.meshGidsOf(id, { stopAtMesh: BRANCH_LAYERS.has(registry.byId(id)?.layer ?? 'organs') }).filter((g) => layers.isOn(registry.get(g)!.layer) && store.isLoaded(g) && !hiddenGids.has(g) && !otherBody.has(g));
  const refreshHighlight = () => highlight.setTarget(hoveredId ? visibleGids(hoveredId) : []);
  const setPicked = (gid: number) => {
    const s = registry.get(gid);
    pickedId = s && layers.isOn(s.layer) ? s.id : null;
    const next = nav.targetFor(pickedId);
    if (next !== hoveredId) {
      hoveredId = next;
      for (const cb of [...hoverListeners]) cb(next ? (registry.byId(next) ?? null) : null);
    }
    refreshHighlight();
  };
  picker.onResult(setPicked);

  /** Última posição do cursor sobre o canvas (CSS), ou null se estiver fora. */
  let pointer: [number, number] | null = null;
  const repick = () => {
    if (pointer) picker.request(...toTarget(...pointer));
  };
  /** Botão apertado: onde, quando e o que estava em destaque (para distinguir clique de arrasto). */
  let press: { x: number; y: number; t: number; target: string | null; dragged: boolean } | null = null;
  const CLICK_PX = 5;
  const CLICK_MS = 400;
  const onPointerMove = (e: PointerEvent) => {
    if (e.buttons !== 0) {
      // arrastando a câmera: depois de 5 px deixa de ser clique e o destaque some
      if (press && !press.dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) > CLICK_PX) {
        press.dragged = true;
        pointer = null;
        picker.cancel();
      }
      return;
    }
    pointer = [e.clientX, e.clientY];
    repick();
  };
  const onPointerLeave = () => {
    pointer = null;
    picker.cancel();
  };
  const onPointerDown = (e: PointerEvent) => {
    press = e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now(), target: hoveredId, dragged: false } : null;
  };
  const onPointerUp = (e: PointerEvent) => {
    const p = press;
    press = null;
    if (p && !p.dragged && performance.now() - p.t <= CLICK_MS && p.target) nav.focus(p.target);
    pointer = [e.clientX, e.clientY];
    repick();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (nav.current) nav.back();
    else resetView(); // na raiz: volta à vista inicial
  };
  // com o mouse parado, o que está sob ele muda quando a câmera se move ou um bloco termina de carregar
  controls.addEventListener('change', repick);
  loader.onProgress(repick);
  loader.onProgress(() => env.invalidateShadows());
  layers.onChange(() => env.invalidateShadows());
  // camada desligada: o que estava em destaque nela some, e o que ficou sob o cursor é detectado de novo
  layers.onChange((layer, on) => {
    if (!on && pickedId && registry.byId(pickedId)?.layer === layer) setPicked(0);
    else refreshHighlight();
    repick();
  });
  loader.onProgress(refreshHighlight); // peças do alvo que acabaram de carregar entram no destaque
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);

  // ── Foco: câmera voa até a estrutura, o resto escurece e as subpartes aparecem ──
  const fly = { active: false, t: 0, fromPos: new THREE.Vector3(), toPos: new THREE.Vector3(), fromTarget: new THREE.Vector3(), toTarget: new THREE.Vector3() };
  const FLY_MS = 600;
  /** Vista que o usuário tinha ao entrar em foco a partir do corpo inteiro: é para ela que o "Voltar" retorna. */
  let rootView: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  const flyToView = (pos: THREE.Vector3, target: THREE.Vector3) => {
    fly.fromPos.copy(camera.position);
    fly.fromTarget.copy(controls.target);
    fly.toPos.copy(pos);
    fly.toTarget.copy(target);
    fly.t = 0;
    fly.active = true;
  };
  const flyTo = (id: string | null) => {
    fly.fromPos.copy(camera.position);
    fly.fromTarget.copy(controls.target);
    const box = id ? (registry.bboxOf(registry.meshGidsOf(id, { body })) ?? registry.byId(id)?.bbox ?? null) : null;
    if (!box) {
      fly.toTarget.copy(TARGET);
      fly.toPos.set(TARGET.x, CAMERA_Y, DISTANCE);
    } else {
      fly.toTarget.set((box[0][0] + box[1][0]) / 2, (box[0][1] + box[1][1]) / 2, (box[0][2] + box[1][2]) / 2);
      const radius = Math.hypot(box[1][0] - box[0][0], box[1][1] - box[0][1], box[1][2] - box[0][2]) / 2;
      const distance = Math.min(DISTANCE, Math.max(0.25, (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.25));
      const dir = _dir.copy(camera.position).sub(controls.target).normalize(); // mantém o ângulo de visão atual
      fly.toPos.copy(fly.toTarget).addScaledVector(dir, distance);
    }
    fly.t = 0;
    fly.active = true;
  };
  /** Peça-mãe cujas filhas ocupam a mesma caixa (IoU ≥ 0,9): some enquanto está na trilha, para as filhas aparecerem. */
  const isSubdivided = (id: string): boolean => {
    const s = registry.byId(id);
    if (!s || s.isGroup || !s.bbox) return false;
    const kids = s.children.map((c) => registry.byId(c)).filter((k) => k && !k.isGroup && !k.attachment && k.bbox) as Structure[];
    if (!kids.length) return false;
    const u = registry.bboxOf(kids.map((k) => registry.gidOf(k.id)))!;
    const vol = (b: typeof u) => Math.max(0, b[1][0] - b[0][0]) * Math.max(0, b[1][1] - b[0][1]) * Math.max(0, b[1][2] - b[0][2]);
    const inter = vol([[0, 1, 2].map((i) => Math.max(u[0][i]!, s.bbox![0][i]!)), [0, 1, 2].map((i) => Math.min(u[1][i]!, s.bbox![1][i]!))] as typeof u);
    return inter / (vol(u) + vol(s.bbox) - inter) >= 0.9;
  };
  const focusListeners = new Set<(path: string[]) => void>();
  /** Marca as peças do foco atual (só as do corpo escolhido). */
  const paintFocus = () => {
    const cur = nav.current;
    focusData.fill(0);
    if (cur) for (const g of registry.meshGidsOf(cur, { body })) focusData[g] = 255;
    focusTexture.needsUpdate = true;
    focusK.value = cur ? 1 : 0;
    const window = cutWindowOf(cur ? registry.bboxOf(registry.meshGidsOf(cur, { body })) : null);
    cut.center.value.set(...window.center);
    cut.radius.value = window.radius;
    store.setCut(window.radius > 0);
  };
  let wasAtRoot = true;
  nav.onChange(() => {
    const cur = nav.current;
    // entrando em foco a partir do corpo: guarda a vista escolhida (altura, zoom, ângulo)
    if (cur && wasAtRoot) rootView = { pos: camera.position.clone(), target: controls.target.clone() };
    const hide = new Set(nav.path.filter(isSubdivided).map((id) => registry.gidOf(id)));
    for (const g of hiddenGids) if (!hide.has(g)) store.setVisible(g, !otherBody.has(g));
    for (const g of hide) store.setVisible(g, false);
    hiddenGids.clear();
    for (const g of hide) hiddenGids.add(g);

    paintFocus();

    if (!cur && rootView) flyToView(rootView.pos, rootView.target);
    else flyTo(cur);
    if (!cur) rootView = null;
    wasAtRoot = !cur;
    env.invalidateShadows();
    // o alvo sob o mouse muda de nível ao entrar/sair do foco
    const next = nav.targetFor(pickedId);
    if (next !== hoveredId) {
      hoveredId = next;
      for (const cb of [...hoverListeners]) cb(next ? (registry.byId(next) ?? null) : null);
    }
    refreshHighlight();
    repick();
    for (const cb of [...focusListeners]) cb(nav.path);
  });

  const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  const _v = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _size = new THREE.Vector2();

  // ── Altura da câmera: sobe e desce pelo corpo, mantendo ângulo e zoom ──
  const bodyBoxes = (layer: Layer) => registry.gidsOfLayer(layer).map((g) => registry.get(g)?.bbox);
  const heightRange: [number, number] = heightRangeOf(bodyBoxes('skin')) ?? heightRangeOf(bodyBoxes('skeleton')) ?? [0, TARGET.y * 2];
  const cameraListeners = new Set<(height: number) => void>();
  controls.addEventListener('change', () => {
    for (const cb of [...cameraListeners]) cb(controls.target.y);
  });
  const setCameraHeight = (y: number) => {
    fly.active = false; // o usuário assumiu a câmera
    shiftToHeight(camera.position, controls.target, y, heightRange);
    controls.update();
  };
  const resetView = () => {
    rootView = null;
    flyTo(nav.current);
  };
  const snapHome = () => {
    rootView = null; // sem vista guardada, sair do foco voa para a vista inicial…
    if (nav.current) nav.home();
    fly.active = false; // …e o voo é cancelado: a câmera já chega lá
    camera.position.set(TARGET.x, CAMERA_Y, DISTANCE);
    controls.target.copy(TARGET);
    // sem amortecimento por um instante, para o embalo de um giro anterior não tirar a câmera do lugar
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    env.invalidateShadows();
  };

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
      return hoveredId;
    },
    get picked() {
      return pickedId;
    },
    get focusPath() {
      return nav.path;
    },
    focus: (id: string) => nav.focus(id),
    back: () => nav.back(),
    home: () => nav.home(),
    piecesOf: (id: string) => visibleGids(id).map((g) => registry.get(g)!.id),
    highlight: (ids: string[]) => {
      hoveredId = ids[0] ?? null;
      highlight.setTarget(ids.flatMap(visibleGids));
    },
    info: (id: string) => content.info(id),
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

  // A versão "com corte" de cada material é compilada na primeira vez que aparece na tela, e isso trava a imagem
  // por um instante. Para a primeira entrada numa parte não travar no meio do voo da câmera, ela aparece uma vez
  // logo depois de cada carga, com raio 0 (nada é cortado).
  let warmPending = 0;
  let warmedBatches = 0;
  const warmCut = () => {
    warmPending++;
    void loader
      .whenIdle()
      .then(async () => {
        // dentro de uma parte com a janela aberta não dá para preparar a outra versão sem piscar a imagem
        if (cut.radius.value > 0 || store.all.length === warmedBatches) return;
        const count = store.all.length;
        store.setCut(true);
        env.invalidateShadows(); // a passada de sombra também tem a sua versão de cada material
        await nextFrame();
        await nextFrame();
        // a compilação acontece na placa de vídeo, depois do quadro enviado: só está pronta quando ela termina
        const device = (renderer.backend as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device;
        if (device) await device.queue.onSubmittedWorkDone();
        store.setCut(cut.radius.value > 0); // se a pessoa entrou numa parte nesse meio-tempo, vale o que o foco decidiu
        env.invalidateShadows();
        await nextFrame();
        if (device) await device.queue.onSubmittedWorkDone();
        warmedBatches = count;
      })
      .finally(() => warmPending--);
  };
  warmCut();
  layers.onChange((_layer, on) => {
    if (on) warmCut();
  });
  layers.onBody(warmCut);
  /** Trocar de modo ou de opacidade refaz os materiais: as versões fora da tela precisam ser preparadas de novo. */
  rewarm = () => {
    warmedBatches = 0;
    warmCut();
  };
  Object.defineProperty(hook, 'warm', { get: () => warmPending === 0 });

  const onResize = () => {
    ctx.resize();
    applyPostTheme();
  };
  window.addEventListener('resize', onResize);
  let wasHighlighting = false;
  const renderFrame = (dt: number) => {
    cut.eye.value.copy(camera.position);
    if (fly.active) {
      fly.t = Math.min(1, fly.t + dt / FLY_MS);
      const k = easeOutCubic(fly.t);
      camera.position.lerpVectors(fly.fromPos, fly.toPos, k);
      controls.target.lerpVectors(fly.fromTarget, fly.toTarget, k);
      if (fly.t >= 1) fly.active = false;
    }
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
  /** Desligado, o laço continua agendado mas não desenha (o benchmark religa o laço por conta própria; a marca fica aqui). */
  let rendering = true;
  let frames = 0;
  const loop = () => {
    if (!rendering) return;
    const now = performance.now();
    const elapsed = now - last;
    last = now;
    frameStats.push(elapsed);
    renderFrame(Math.min(100, elapsed));
    picker.update();
    frames++;
  };
  renderer.setAnimationLoop(loop);
  const setRendering = (on: boolean) => {
    if (on === rendering) return;
    rendering = on;
    if (!on) return;
    last = performance.now(); // o tempo parado não conta como um quadro longo
    env.invalidateShadows(); // a sombra só é refeita quando algo muda: ao voltar, refaz
  };
  const gpuIdle = async () => {
    const device = (renderer.backend as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device;
    if (device) await device.queue.onSubmittedWorkDone();
  };
  const warmUp = async () => {
    await loader.whenIdle();
    // os materiais (inclusive a versão com corte) são preparados pelo laço; sem desenho não há o que esperar
    while (rendering && warmPending > 0) await nextFrame();
    if (rendering) {
      await nextFrame();
      await nextFrame();
    }
    await gpuIdle();
  };
  Object.defineProperty(hook, 'rendering', { get: () => rendering });
  Object.defineProperty(hook, 'frames', { get: () => frames });
  hook.setRendering = setRendering;
  hook.warmUp = warmUp;
  hook.snapHome = snapHome;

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
  hook.camera = () => ({
    target: controls.target.toArray() as [number, number, number],
    position: camera.position.toArray() as [number, number, number],
    distance: camera.position.distanceTo(controls.target),
  });
  hook.heightRange = heightRange;
  hook.setCameraHeight = setCameraHeight;
  hook.resetView = resetView;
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
    rewarm();
    for (const cb of [...modeListeners]) cb(mode);
  };
  Object.defineProperty(hook, 'mode', { get: () => viewMode });
  hook.setMode = setMode;

  const bodyListeners = new Set<(body: Body) => void>();
  const setBody = (next: Body) => {
    if (next === body) return;
    body = next;
    otherBody.clear();
    for (const g of registry.gidsOutside(next)) otherBody.add(g);
    applyBody();
    layers.setBody(next); // baixa os chunks desse corpo que ainda faltam
    // quem estava dentro de uma parte que não existe neste corpo volta ao corpo inteiro
    if (nav.path.some((id) => !registry.inBody(id, next))) nav.home();
    else paintFocus();
    env.invalidateShadows();
    refreshHighlight();
    repick();
    for (const cb of [...bodyListeners]) cb(next);
  };
  Object.defineProperty(hook, 'body', { get: () => body });
  hook.setBody = setBody;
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
    highlight: (ids) => highlight.setTarget(ids.flatMap((id) => registry.meshGidsOf(id, { body }))),
    stats,
    info: (id) => content.info(id),
    relatedOwner: (id) => {
      const info = content.info(id);
      const key = info.inherited?.key;
      if (!key || key.startsWith('@')) return null;
      // primeiro o ancestral que tem a ficha; senão (regra de órgão, área de fixação) a estrutura com essa ficha, de preferência do mesmo lado
      for (let p = registry.byId(id)?.parent; p; p = registry.byId(p)?.parent) if (content.info(p).own?.key === key) return p;
      const owners = content.ownersOf(key).filter((o) => registry.inBody(o, body));
      const side = registry.byId(id)?.side ?? null;
      return owners.find((o) => registry.byId(o)?.side === side) ?? owners[0] ?? null;
    },
    nameOf: (id) => {
      const s = registry.byId(id);
      const tecnico = s?.display ?? id;
      const pt = content.ptName(id, !!s?.attachment);
      return { text: pt?.text ?? tecnico, origem: pt?.origem ?? 'ingles', side: s?.side ?? null, tecnico };
    },
    subparts: (id) => (registry.byId(id)?.children ?? []).filter((c) => !registry.byId(c)?.attachment && registry.inBody(c, body)),
    parentOf: (id) => {
      const parent = registry.byId(registry.byId(id)?.parent ?? '');
      return parent && registry.inBody(parent.id, body) ? { id: parent.id, isGroup: parent.isGroup } : null;
    },
    get cameraHeight() {
      return controls.target.y;
    },
    heightRange,
    setCameraHeight,
    resetView,
    snapHome,
    whenLoaded: () => loader.whenIdle(),
    warmUp,
    setRendering,
    get rendering() {
      return rendering;
    },
    onCamera: (cb) => {
      cameraListeners.add(cb);
      return () => cameraListeners.delete(cb);
    },
    focus: (id) => nav.focus(id),
    back: () => nav.back(),
    home: () => nav.home(),
    goTo: (index) => nav.goTo(index),
    get focusPath() {
      return nav.path;
    },
    onFocus: (cb) => {
      focusListeners.add(cb);
      return () => focusListeners.delete(cb);
    },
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
    get body() {
      return body;
    },
    setBody,
    onBody: (cb) => {
      bodyListeners.add(cb);
      return () => bodyListeners.delete(cb);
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
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    },
  };
}
