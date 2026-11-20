# Atlas Anatomia 3D — Plano 2: Motor de renderização + hover

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans (execução **nativa**, na sessão principal). **Proibido usar subagentes.** Passos em checkbox (`- [ ]`).

**Objetivo:** substituir o visualizador de validação por um motor WebGPU que mostra as 3.921 estruturas em lotes, carrega as camadas sob demanda e, ao passar o mouse, aumenta, acende e contorna a parte apontada — com medidor de desempenho e benchmark.

**Arquitetura:** `WebGPURenderer` (reserva WebGL2 automática) desenha um `BatchedMesh` por *chunk × material*; cada material soma `userData.idBase` do lote ao índice da instância e grava o **id global (gid)** num segundo alvo de renderização (MRT), junto com a intensidade de destaque. O hover lê **1 pixel** desse alvo (assíncrono). O destaque é um **conjunto de gids**: uma textura de estado (1 texel por gid) alimenta brilho/escurecimento no material, e as matrizes das instâncias são escaladas em torno de um centro comum. O pós-processamento desenha o contorno a partir do canal de destaque e o bloom a partir do alvo `emissive`. Lógica pura (ids, registro, matemática do hover, camadas) fica em módulos sem Three, testados no Vitest; o que depende de GPU é testado no Edge via Playwright.

**Stack:** Three 0.187 (`three/webgpu`, `three/tsl`), Svelte 5, Vitest 5, Playwright 1.65 com `channel: 'msedge'`.

**Spec (design):** `docs/superpowers/specs/2026-11-19-atlas-anatomia-3d-design.md` (§5.3, §6, §6.1, §8) + `ATLAS_ANATOMIA_3D.md` (§3, §7, §8.1, §11).

## Resultado do spike (19/11/2026) — base das decisões

Medido no Edge, RTX 5080 Laptop ("nvidia blackwell"), 2560×1440, pixel ratio 1, sem pós:

| Verificação | Resultado |
|---|---|
| WebGPU real + `BatchedMesh` com cor/visibilidade/matriz por instância | funciona |
| Tudo ligado (3.921 estruturas, 9,27 M triângulos) | **4,3 ms/quadro** de GPU (≈ 233 FPS); camadas padrão: 3,7 ms |
| Leitura de 1 px do alvo de id (`readRenderTargetPixelsAsync`) | 1,5–4 ms, ids corretos |
| Mouse atravessa a pele de vidro (15%) | funciona **só** com `setBlendMode('id', BlendMode(MaterialBlending))` no MRT e a pele gravando `vec4(0)`; cabelo (opaco) é detectado |
| Um material compartilhado + `userData('idBase','float')` por lote | funciona |
| Reserva WebGL2 (`forceWebGL`) | renderiza e detecta, com **Y invertido** na leitura; 17 ms por leitura (1ª: ~800 ms) |
| Chromium do Playwright | **sem WebGPU** (falta `dxcompiler.dll`) → testes usam o Edge instalado |
| Fígado × segmentos | o fígado sempre vence a detecção (49 amostras); segmentos ficam por dentro — sem tratamento especial agora |
| Draw calls | 1 por instância visível no WebGPU (3.922) — ver Restrições |

## Restrições globais

- **Sem MSAA** na passada da cena (`samples: 0`): MSAA faria a média de ids nas bordas. Anti-serrilhado vem por nó de pós (FXAA neste plano; TRAA no Plano 3).
- **Alvo `id`** (RGBA8, `UnsignedByteType`): `r = gid % 256`, `g = floor(gid / 256)`, `b = destaque (0–1)`, `a = 1`. `gid = 0` significa "nada". Material translúcido grava **id inteiro ou nada** (`vec4(0)`), nunca valor misturado: detectável se opacidade ≥ 0,5.
- **Camadas ligadas no início** (design §5.3): pele (vidro 15%), esqueleto, órgãos, artérias, veias, coração, encéfalo, nervos. Desligadas: músculos, fáscias, membranas, articulações, linfático, fixações, referências — **carregadas só quando ligadas**.
- **Hover** (design §5.3; avanço para a câmera **removido na execução**, ver DECISIONS): aumento de **5%** (diagonal ≥ 0,30 m) a **14%** (diagonal ≤ 0,03 m), interpolado linearmente em log da diagonal; avanço em direção à câmera de `min(0,02 m, 0,15 × diagonal)`; transição de **180 ms** com `easeOutCubic`; vizinhos escurecidos para 75%; contorno ciano `#3de8ff`; brilho quente `#ffb070`.
- **Desempenho:** resolução nativa (`devicePixelRatio` real). Piso **60 FPS**, meta 120, com tudo ligado. **O orçamento "< 100 draw calls" da spec é substituído por tempo de quadro**: no WebGPU o `BatchedMesh` emite um `drawIndexed` por instância e o custo medido é 4,3 ms. Registrar em `docs/DECISIONS.md`.
- **LOD:** o motor carrega só o LOD0 neste plano (a 4,3 ms não há ganho). Os arquivos LOD1/LOD2 continuam sendo gerados; a troca por `setGeometryIdAt` entra quando o medidor mostrar necessidade (Plano 3, com sombras e pós pesados).
- **Hover por peça:** o destaque atua sobre a malha apontada. A API já recebe um **conjunto** de ids; agrupar em partes reconhecíveis (níveis de navegação) é do Plano 4.
- Texto de interface em pt-BR. Commits ao fim de cada task, com `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Foco de revisão

1. **Mouse sai do canvas ou passa sobre o painel** → destaque some (não fica preso). Teste na Task 7.
2. **Leitura de pixel atrasada chega depois de o mouse já ter mudado** → só a leitura mais recente vale; nunca duas em voo. Teste na Task 5.
3. **Camada desligada no meio do hover** de uma peça dela → destaque limpa e a peça não fica detectável. Teste na Task 7.
4. **Redimensionar a janela** → detecção continua acertando (coordenadas em pixels do alvo, não do CSS). Teste na Task 7.
5. **Falha ao baixar um chunk** → erro visível com o nome da camada, demais camadas seguem funcionando. Teste na Task 4.

---

## Estrutura de arquivos

```
src/engine/
  ids.ts            # encodeGid / decodeGid
  registry.ts       # StructureRegistry: gid ↔ id, camadas, descendentes
  hover-math.ts     # scaleFor, advanceFor, easeOutCubic, hoverMatrix (sem Three: matrizes 4×4 em Float32Array)
  layers.ts         # LayerState: visibilidade, ordem de carga
  tissue-colors.ts  # (movido de src/viewer/)
  renderer.ts       # createRenderer: WebGPURenderer, RenderPipeline, MRT, resize
  materials.ts      # MaterialFactory: material provisório por (camada, tecido) com nós de id/destaque
  batches.ts        # BatchStore: BatchedMesh por chunk × material; handle por gid
  loader.ts         # ChunkLoader: carga por camada com progresso e erro
  picking.ts        # Picker: 1 px, assíncrono, 1 leitura em voo
  highlight.ts      # HighlightController: conjunto de gids, animação, textura de estado
  postfx.ts         # contorno + bloom seletivo + FXAA
  stats.ts          # FrameStats
  engine.ts         # createEngine(canvas): fachada para a interface
src/ui/LayerPanel.svelte, HoverLabel.svelte, DebugOverlay.svelte
src/App.svelte      # passa a usar o motor
tests/engine/*.test.ts · tests/e2e/engine.spec.ts · perf/bench.spec.ts · perf/REPORT.md
(removidos: src/viewer/debug-viewer.ts, tests/e2e/viewer.spec.ts)
```

---

### Task 1: Ids, registro e matemática do hover (lógica pura)

**Arquivos:**
- Criar: `src/engine/ids.ts`, `src/engine/registry.ts`, `src/engine/hover-math.ts`, `tests/engine/ids.test.ts`, `tests/engine/registry.test.ts`, `tests/engine/hover-math.test.ts`
- Alterar: `vitest.config.ts` (incluir `tests/engine/**/*.test.ts`), `tsconfig.node.json` (incluir `src/engine/**/*.ts` puros), `docs/DECISIONS.md` (tabela do spike + rulings das Restrições)

**Interfaces:**
- Produz:
  - `encodeGid(gid: number): [r: number, g: number]` (bytes 0–255) · `decodeGid(r: number, g: number): number` · `MAX_GID = 65535`
  - `class StructureRegistry { constructor(structures: Structure[]); readonly count: number; gidOf(id: string): number; get(gid: number): Structure | undefined; byId(id: string): Structure | undefined; meshGidsOf(id: string): number[] /* a própria se for malha + todas as malhas descendentes */; gidsOfLayer(layer: Layer): number[]; bboxOf(gids: number[]): BBox | null }` — gids começam em **1**, na ordem de `structures.json`, só para não-grupos.
  - `scaleFor(diagonalM: number): number` (1,05–1,14) · `advanceFor(diagonalM: number): number` · `easeOutCubic(t: number): number` · `hoverMatrix(out: Float32Array, base: Float32Array, center: Vec3, scale: number, advance: Vec3): Float32Array` (coluna-maior, `T(advance)·T(c)·S(scale)·T(−c)·base`)

- [ ] **Passo 1: Testes que falham**

```ts
test('gid ida e volta em 2 bytes', () => {
  for (const g of [0, 1, 255, 256, 3921, 65535]) expect(decodeGid(...encodeGid(g))).toBe(g);
  expect(encodeGid(256)).toEqual([0, 1]);
});
test('registro: gids a partir de 1, grupos sem gid, descendentes', () => {
  const r = new StructureRegistry([group('heart', ['lv', 'valves']), mesh('lv', 'heart'), group('valves', ['av'], 'heart'), mesh('av', 'valves'), mesh('femur-l')]);
  expect(r.count).toBe(3);
  expect(r.gidOf('lv')).toBe(1);
  expect(r.gidOf('heart')).toBe(0);
  expect(r.get(0)).toBeUndefined();
  expect(r.meshGidsOf('heart').sort()).toEqual([1, 2]);
  expect(r.meshGidsOf('femur-l')).toEqual([3]);
  expect(r.bboxOf([1, 2])).toEqual([[-1, 0, -1], [2, 1, 1]]);   // união das bboxes de teste
});
test('aumento: 14% nas pequenas, 5% nas grandes, monotônico', () => {
  expect(scaleFor(0.01)).toBeCloseTo(1.14); expect(scaleFor(0.03)).toBeCloseTo(1.14);
  expect(scaleFor(0.30)).toBeCloseTo(1.05); expect(scaleFor(2)).toBeCloseTo(1.05);
  expect(scaleFor(0.1)).toBeGreaterThan(1.05); expect(scaleFor(0.1)).toBeLessThan(1.14);
  expect(advanceFor(0.05)).toBeCloseTo(0.0075); expect(advanceFor(1)).toBeCloseTo(0.02);
});
test('easeOutCubic', () => { expect(easeOutCubic(0)).toBe(0); expect(easeOutCubic(1)).toBe(1); expect(easeOutCubic(0.5)).toBeCloseTo(0.875); });
test('hoverMatrix escala em torno do centro e avança', () => {
  const m = hoverMatrix(new Float32Array(16), IDENTITY, [1, 2, 3], 2, [0, 0, 0.5]);
  expect(apply(m, [1, 2, 3])).toEqual([1, 2, 3.5]);     // o centro só avança
  expect(apply(m, [2, 2, 3])).toEqual([3, 2, 3.5]);     // 1 unidade do centro vira 2
});
```

- [ ] **Passo 2:** `npx vitest run tests/engine` → FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Registrar em `docs/DECISIONS.md` a tabela do spike e as decisões de Restrições globais (draw calls → tempo de quadro; LOD0 apenas; hover por peça; sem MSAA; Edge nos testes).
- [ ] **Passo 6:** Commit `feat(engine): ids, registro de estruturas e matemática do hover`.

---

### Task 2: Estado das camadas

**Arquivos:**
- Criar: `src/engine/layers.ts`, `tests/engine/layers.test.ts`
- Mover: `src/viewer/tissue-colors.ts` → `src/engine/tissue-colors.ts` (atualizar imports e `tests/pipeline/tissue-colors.test.ts` → `tests/engine/`)

**Interfaces:**
- Consome: `Manifest`, `Layer`, `DEFAULT_LAYER_STATE`.
- Produz: `class LayerState { constructor(manifest: Manifest, initial?: Record<Layer, boolean>); isOn(l: Layer): boolean; set(l: Layer, on: boolean): void; chunksOf(l: Layer): string[]; /** chunks de camadas ligadas, na ordem de prioridade */ pendingChunks(loaded: ReadonlySet<string>): string[]; onChange(cb: (l: Layer, on: boolean) => void): () => void }` — prioridade de carga: `skin, organs, heart, skeleton, brain, arteries, veins, nerves`, depois as demais na ordem de `ALL_LAYERS`.

- [ ] **Passo 1: Testes que falham**

```ts
test('pendentes: só camadas ligadas, na ordem de prioridade, sem os já carregados', () => {
  const ls = new LayerState(manifestOf({ skin: ['skin'], muscles: ['muscles-trunk'], organs: ['organs'], skeleton: ['skeleton-head', 'skeleton-trunk'] }));
  expect(ls.pendingChunks(new Set())).toEqual(['skin', 'organs', 'skeleton-head', 'skeleton-trunk']);
  expect(ls.pendingChunks(new Set(['skin', 'organs']))).toEqual(['skeleton-head', 'skeleton-trunk']);
  ls.set('muscles', true);
  expect(ls.pendingChunks(new Set(['skin', 'organs', 'skeleton-head', 'skeleton-trunk']))).toEqual(['muscles-trunk']);
});
test('onChange avisa e pode cancelar a inscrição', () => {
  const ls = new LayerState(manifestOf({ skin: ['skin'] })); const seen: string[] = [];
  const off = ls.onChange((l, on) => seen.push(`${l}:${on}`)); ls.set('skin', false); ls.set('skin', false); off(); ls.set('skin', true);
  expect(seen).toEqual(['skin:false']);   // sem evento repetido nem após cancelar
});
```

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS (suíte inteira).
- [ ] **Passo 5:** Commit `feat(engine): estado e prioridade de carga das camadas`.

---

### Task 3: Renderizador, materiais e lotes — o corpo na tela em WebGPU

**Arquivos:**
- Criar: `src/engine/renderer.ts`, `src/engine/materials.ts`, `src/engine/batches.ts`, `src/engine/engine.ts`, `tests/e2e/engine.spec.ts`
- Alterar: `src/App.svelte`, `playwright.config.ts` (`channel: 'msedge'`, args `--enable-unsafe-webgpu --enable-gpu --ignore-gpu-blocklist`), `package.json` (nada novo a instalar)
- Remover: `src/viewer/debug-viewer.ts`, `tests/e2e/viewer.spec.ts`

**Interfaces:**
- Consome: Task 1 e 2.
- Produz:
  - `createRenderer(canvas, opts: { forceWebGL?: boolean }): Promise<{ renderer: WebGPURenderer; backend: 'webgpu' | 'webgl2'; scene; camera; pipeline: RenderPipeline; scenePass; idTexture: Texture; render(): void; resize(): void }>` — `antialias: false`, pixel ratio nativo, MRT `{ output, id, emissive }` com `setBlendMode('id', new BlendMode(MaterialBlending))`, `idTexture.type = UnsignedByteType`.
  - `class MaterialFactory { constructor(nodes: { stateTexture: DataTexture; dim: UniformNode<number> }); get(layer: Layer, tissue: Tissue): MeshPhysicalNodeMaterial; setLayerOpacity(layer: Layer, opacity: number): void }` — chave `(camada, tecido)`; `gid = userData('idBase','float') + float(batchIndirectIndex)`; pele-tecido-pele nasce com opacidade `SKIN_OPACITY` (0,15), `transparent`, `depthWrite: false`; saída MRT `id` conforme Restrições (o destaque em `b` entra na Task 6 — aqui `b = 0`).
  - `class BatchStore { constructor(scene, materials: MaterialFactory, registry: StructureRegistry); addChunk(chunk: string, layer: Layer, meshes: Mesh[]): void; has(chunk: string): boolean; setLayerVisible(layer: Layer, on: boolean): void; setMatrix(gid: number, m: Matrix4): void; baseMatrix(gid: number): Matrix4; isLoaded(gid: number): boolean; readonly loadedCount: number }` — um `BatchedMesh` por *chunk × material*, `perObjectFrustumCulled = true`, `sortObjects = false`, `userData.idBase` tal que `idBase + instanceId = gid` (instâncias adicionadas em ordem crescente de gid dentro do lote; se os gids do lote não forem contíguos, usar uma faixa por trecho contíguo → mais de um lote).
  - `createEngine(canvas, opts?: { forceWebGL?: boolean }): Promise<Engine>` com, nesta task: `backend`, `registry`, `layers: LayerState`, `dispose()`, e o gancho de teste `window.__atlas = { backend, structureCount, loadedChunks, totalChunks, errors: string[] }` (`totalChunks` = chunks das camadas ligadas).
- Nesta task o motor carrega os chunks das camadas ligadas de uma vez (o carregador com progresso é a Task 4), com câmera frontal fixa + `OrbitControls` com amortecimento, luz hemisférica + direcional + contraluz ciano (provisórias; o visual é o Plano 3).

- [ ] **Passo 1: Teste e2e que falha** (`tests/e2e/engine.spec.ts`)

```ts
const ready = (page) => page.waitForFunction(() => { const a = (window as any).__atlas; return a && a.totalChunks > 0 && a.loadedChunks === a.totalChunks; }, null, { timeout: 120_000 });

test('renderiza em WebGPU real as camadas iniciais', async ({ page }) => {
  await page.goto('/'); await ready(page);
  const a = await page.evaluate(() => (window as any).__atlas);
  expect(a.backend).toBe('webgpu');                 // reserva silenciosa reprova
  expect(a.errors).toEqual([]);
  const all = await (await page.request.get('/data/structures.json')).json();
  const on = ['skin', 'skeleton', 'organs', 'arteries', 'veins', 'heart', 'brain', 'nerves'];
  expect(a.structureCount).toBe(all.filter((s) => !s.isGroup && on.includes(s.layer)).length);
  // não é uma tela preta: o centro do tórax tem pixels claros
  const shot = await page.screenshot({ clip: { x: 760, y: 280, width: 80, height: 80 } });
  expect(await meanLuma(shot)).toBeGreaterThan(40);
});
```

(`meanLuma` em `tests/e2e/helpers.ts`: decodifica o PNG com `page.evaluate` + `createImageBitmap`/canvas 2D e devolve a média 0–255.)

- [ ] **Passo 2:** `npm run test:e2e` → FAIL. **Passo 3:** Implementar. **Passo 4:** PASS; `npm test` e `npm run check` PASS.
- [ ] **Passo 5:** Commit `feat(engine): renderizador WebGPU, materiais com id e lotes por chunk`.

---

### Task 4: Carregador por camada com progresso

**Arquivos:**
- Criar: `src/engine/loader.ts`, `tests/engine/loader.test.ts`, `src/ui/LayerPanel.svelte`
- Alterar: `src/engine/engine.ts`, `src/App.svelte`, `tests/e2e/engine.spec.ts`

**Interfaces:**
- Produz:
  - `class ChunkLoader { constructor(deps: { layers: LayerState; manifest: Manifest; fetchChunk(file: string): Promise<Mesh[]>; addChunk(chunk: string, layer: Layer, meshes: Mesh[]): void; concurrency?: number /* 4 */ }); start(): void; progress(layer: Layer): { loaded: number; total: number; error?: string }; onProgress(cb: () => void): () => void; whenIdle(): Promise<void> }` — carrega `pendingChunks` em ordem, reagindo a `layers.onChange`; falha de um chunk marca `error` na camada e **segue** com os demais; nunca carrega o mesmo chunk duas vezes.
  - `fetchChunk` real: `GLTFLoader` + `MeshoptDecoder` (com `MeshoptDecoder.useWorkers(4)` quando disponível), devolvendo as malhas com `userData.id`.
  - `Engine` ganha: `setLayer(layer, on)`, `layerProgress(layer)`, `onProgress(cb)`.
  - `LayerPanel.svelte`: caixa por camada com rótulo pt-BR, barra/contador `carregando 2/4` enquanto pendente e mensagem de erro por camada.

- [ ] **Passo 1: Testes que falham** (unitários com `fetchChunk` falso)

```ts
test('carrega só camadas ligadas, em ordem, e reage quando uma camada é ligada', async () => { /* skin+organs ligadas → addChunk('skin'), ('organs'); set('muscles', true) → addChunk('muscles-trunk'); nenhum chunk repetido */ });
test('falha de um chunk não trava os outros e aparece no progresso da camada', async () => { /* fetch de 'organs' rejeita → progress('organs').error contém 'organs'; 'skeleton-*' carregam; whenIdle resolve */ });
test('respeita o limite de concorrência', async () => { /* 6 chunks, concurrency 2 → nunca mais de 2 fetches em voo */ });
```

e2e (acrescentar): `ligar "Músculos" carrega a camada sob demanda` — antes do clique `structureCount` não inclui músculos; após `getByLabel('Músculos').check()` e ocioso, inclui os 601.

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS (unit + e2e).
- [ ] **Passo 5:** Commit `feat(engine): carga por camada com progresso e tolerância a falha`.

---

### Task 5: Detecção sob o mouse (picking)

**Arquivos:**
- Criar: `src/engine/picking.ts`, `tests/engine/picking.test.ts`
- Alterar: `src/engine/engine.ts`, `tests/e2e/engine.spec.ts`

**Interfaces:**
- Produz:
  - `class Picker { constructor(read: (x: number, y: number) => Promise<Uint8Array | Float32Array>); /** coordenadas em pixels do alvo */ request(x: number, y: number): void; cancel(): void; /** chamar 1× por quadro, depois de renderizar */ update(): void; onResult(cb: (gid: number) => void): () => void }` — no máximo **uma** leitura em voo; se chegarem novos `request` durante a leitura, só o último é lido em seguida; resultado de leitura cancelada/obsoleta é descartado; `cancel()` emite `0`.
  - `readIdPixel` real em `engine.ts`: converte coordenada CSS → pixel do alvo (`× devicePixelRatio`, e **Y invertido se `backend === 'webgl2'`**), chama `renderer.readRenderTargetPixelsAsync(rt, x, y, 1, 1, índice de idTexture)`, normaliza `Float32Array` (×255) e decodifica com `decodeGid`.
  - `Engine` ganha: `onHover(cb: (s: Structure | null) => void)`, e o gancho `__atlas.pickAt(cssX, cssY): Promise<string | null>` (id da estrutura).

- [ ] **Passo 1: Testes que falham**

```ts
test('uma leitura por vez; só o pedido mais recente é atendido', async () => {
  const calls: [number, number][] = []; const gate = deferred<Uint8Array>();
  const p = new Picker((x, y) => { calls.push([x, y]); return calls.length === 1 ? gate.promise : Promise.resolve(px(7)); });
  const got: number[] = []; p.onResult((g) => got.push(g));
  p.request(1, 1); p.update(); p.request(2, 2); p.request(3, 3); p.update();
  expect(calls).toEqual([[1, 1]]);
  gate.resolve(px(5)); await flush(); p.update(); await flush();
  expect(calls).toEqual([[1, 1], [3, 3]]);          // (2,2) nunca é lido
  expect(got).toEqual([7]);                          // o resultado de (1,1) ficou obsoleto
});
test('cancel emite 0 e descarta a leitura em voo', async () => { /* request → update → cancel → resolve(px(9)) → got = [0] */ });
```

e2e (acrescentar), câmera frontal padrão, viewport 1600×900:

```ts
test('o mouse atravessa a pele de vidro e acerta as estruturas', async ({ page }) => {
  await page.goto('/'); await ready(page);
  const pick = (x, y) => page.evaluate(([x, y]) => (window as any).__atlas.pickAt(x, y), [x, y]);
  expect(await pick(800, 325)).toMatch(/sternum|rib|costal/);     // centro do tórax
  expect(await pick(800, 60)).toBe('hairs-of-head');               // cabelo é opaco
  expect(await pick(40, 40)).toBeNull();                           // fundo
  expect(await pick(823, 560)).toMatch(/^femur-l/);
});
```

(Ajustar as coordenadas à projeção real se o enquadramento diferir; registrar os valores finais no teste.)

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(engine): detecção por id com leitura assíncrona de 1 pixel`.

---

### Task 6: Destaque — aumento, brilho e escurecimento dos vizinhos

**Arquivos:**
- Criar: `src/engine/highlight.ts`, `tests/engine/highlight.test.ts`, `src/ui/HoverLabel.svelte`
- Alterar: `src/engine/materials.ts` (nós de destaque), `src/engine/engine.ts`, `src/App.svelte`, `tests/e2e/engine.spec.ts`

**Interfaces:**
- Produz:
  - `class HighlightController { constructor(deps: { registry: StructureRegistry; state: Uint8Array /* 1 byte por gid */; markStateDirty(): void; setMatrix(gid: number, m: Float32Array): void; baseMatrix(gid: number): Float32Array; isLoaded(gid: number): boolean; setDim(v: number): void }); /** conjunto vazio = limpar */ setTarget(gids: number[]): void; /** dt em ms; cameraPos em mundo */ update(dt: number, cameraPos: Vec3): void; readonly active: boolean }` — mantém o conjunto atual subindo 0→1 e conjuntos anteriores descendo até 0 (cada um com seu centro/escala), 180 ms; ao zerar, restaura a matriz base; `state[gid] = round(amount × 255)`; `setDim(maior amount ativo)`.
  - Material: `amount = textureLoad(stateTexture, ivec2(gid % 128, gid / 128)).r`; `emissiveNode = cor(#ffb070) × amount × 1,6`; `colorNode = base × mix(1, 0,75, dim × (1 − amount))`; alvo `id.b = amount`.
  - `Engine`: `onHover` passa a alimentar `setTarget(registry.meshGidsOf(id))` (hoje, a própria peça) e expõe `highlight(ids: string[])` para o Plano 4.
  - `HoverLabel.svelte`: nome + camada perto do cursor (provisório; a caixa de informação é do Plano 4).

- [ ] **Passo 1: Testes que falham**

```ts
test('conjunto de várias malhas cresce em torno de um centro comum', () => {
  const h = make({ boxes: { 1: [[0, 0, 0], [1, 1, 1]], 2: [[2, 0, 0], [3, 1, 1]] } });
  h.setTarget([1, 2]); h.update(180, [0, 0, 10]);
  const c = [1.5, 0.5, 0.5];                              // centro da união
  expect(h.active).toBe(true); expect(state[1]).toBe(255); expect(state[2]).toBe(255);
  // os dois se afastam do centro comum (x de 1 diminui, x de 2 aumenta)
  expect(apply(matrices[1], [0.5, 0.5, 0.5])[0]).toBeLessThan(0.5);
  expect(apply(matrices[2], [2.5, 0.5, 0.5])[0]).toBeGreaterThan(2.5);
});
test('troca de alvo: o anterior desce enquanto o novo sobe, e a matriz base volta', () => {
  h.setTarget([1]); h.update(180, cam); h.setTarget([2]); h.update(90, cam);
  expect(state[1]).toBeGreaterThan(0); expect(state[1]).toBeLessThan(255); expect(state[2]).toBeGreaterThan(0);
  h.update(180, cam); expect(state[1]).toBe(0); expect(matrices[1]).toEqual(base[1]); expect(dim).toBeCloseTo(1);
  h.setTarget([]); h.update(180, cam); expect(h.active).toBe(false); expect(dim).toBe(0);
});
test('gid não carregado é ignorado sem erro', () => { h.setTarget([99]); h.update(16, cam); expect(h.active).toBe(false); });
```

e2e (acrescentar): `passar o mouse aumenta e acende a peça` — mover o mouse para o fêmur esquerdo; esperar `__atlas.hovered === 'femur-l…'`; após 300 ms, a luminância média de um recorte sobre o fêmur é maior que antes do hover e o `HoverLabel` mostra "Femur".

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(engine): destaque por conjunto com aumento, brilho e escurecimento`.

---

### Task 7: Contorno, bloom seletivo e casos de borda do hover

**Arquivos:**
- Criar: `src/engine/postfx.ts`
- Alterar: `src/engine/renderer.ts`, `src/engine/engine.ts`, `tests/e2e/engine.spec.ts`

**Interfaces:**
- Produz: `buildPostFx(scenePass, opts: { outlineColor: Color; outlinePx: number /* 2 × devicePixelRatio */; bloom: { strength: 0.9; radius: 0.4; threshold: 0 } }): Node` — saída = `fxaa( output + contorno + bloom(emissive) )`; contorno: no pixel com `id.b == 0`, máximo de `id.b` em 8 amostras a `outlinePx` de distância × cor do contorno (fora da peça), mais um anel interno fino onde `id.b > 0` e algum vizinho é 0.
- `Engine`: `pointerleave` do canvas e ponteiro sobre elementos de interface → `picker.cancel()`; desligar camada → se a peça em destaque for dela, limpar; `resize` recalcula tamanhos do alvo.

- [ ] **Passo 1: Testes e2e que falham**

```ts
test('contorno ciano aparece em volta da peça apontada', async ({ page }) => { /* hover no fêmur; conta pixels com b>180 && r<120 (ciano) num recorte em volta: > 50; sem hover: 0 */ });
test('sair do canvas limpa o destaque', async ({ page }) => { /* hover → mouse.move para o painel → __atlas.hovered === null em < 500 ms */ });
test('desligar a camada da peça em destaque limpa o hover e ela deixa de ser detectável', async ({ page }) => { /* hover fêmur → desmarcar Esqueleto → hovered null; pickAt no mesmo ponto não devolve osso */ });
test('após redimensionar, a detecção continua certa', async ({ page }) => { /* setViewportSize(1200×800) → pickAt(centro do tórax recalculado) casa /sternum|rib|costal/ */ });
```

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(engine): contorno por id, bloom seletivo e limpeza do hover`.

---

### Task 8: Medidor (F2), reserva WebGL2 e benchmark

**Arquivos:**
- Criar: `src/engine/stats.ts`, `tests/engine/stats.test.ts`, `src/ui/DebugOverlay.svelte`, `perf/bench.spec.ts`, `perf/REPORT.md` (gerado)
- Alterar: `src/engine/engine.ts`, `src/App.svelte`, `playwright.config.ts` (projeto `perf` separado, args `--disable-gpu-vsync --disable-frame-rate-limit`), `package.json` (`"bench": "playwright test --project=perf"`), `tests/e2e/engine.spec.ts`

**Interfaces:**
- Produz:
  - `class FrameStats { push(frameMs: number): void; readonly fps: number; readonly avgMs: number; readonly p95Ms: number; reset(): void }` — janela móvel de 120 quadros.
  - `Engine.stats(): { backend; fps; avgMs; p95Ms; drawCalls; triangles; loadedChunks; totalChunks; structures; pickMs }` e `__atlas.stats()`.
  - `DebugOverlay.svelte`: alterna com **F2**; mostra os campos acima.
  - `?webgl` na URL força a reserva WebGL2.
  - `perf/bench.spec.ts`: liga todas as camadas, espera ocioso, gira a câmera 360° em 240 quadros (via `__atlas.orbitTo(angle)` + `await gpuDone`), depois passa o mouse por 50 pontos sobre o corpo; grava `perf/last.json` e `perf/REPORT.md`; **falha** se `fps médio < 60` ou se `p95Ms` piorar > 10% em relação a `perf/baseline.json` (criado na 1ª execução).

- [ ] **Passo 1: Testes que falham**

```ts
test('FrameStats: média, p95 e janela móvel', () => {
  const s = new FrameStats(); for (let i = 0; i < 100; i++) s.push(10); for (let i = 0; i < 20; i++) s.push(30);
  expect(s.avgMs).toBeCloseTo((100 * 10 + 20 * 30) / 120); expect(s.p95Ms).toBe(30); expect(s.fps).toBeCloseTo(1000 / s.avgMs);
  for (let i = 0; i < 120; i++) s.push(5); expect(s.avgMs).toBe(5);
});
```

e2e: `F2 mostra o medidor com backend webgpu` · `reserva WebGL2 (?webgl) renderiza e detecta` (`backend === 'webgl2'`, `pickAt` do cabelo devolve `hairs-of-head`).

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS; `npm run bench` gera `perf/REPORT.md` com FPS ≥ 60.
- [ ] **Passo 5:** Atualizar `docs/DECISIONS.md` com os números do benchmark (resolução, FPS médio, p95, tempo de detecção). Capturas em `docs/visual/plano2-hover-*.png` (hover num osso, num órgão e num vaso) e envio ao dono.
- [ ] **Passo 6:** Commit `feat(engine): medidor F2, reserva WebGL2 e benchmark`.

---

## Encerramento do Plano 2

- [ ] `npm test`, `npm run check`, `npm run test:e2e`, `npm run bench`, `npm run build` → tudo PASS.
- [ ] `docs/DECISIONS.md` atualizado; capturas enviadas.
- [ ] Escrever o Plano 3 (visual: materiais TSL por tecido, texturas, HDRI, ambiente futurista, pós Ultra).
