# Atlas Anatomia 3D — Plano 1: Setup + Pipeline de assets + Visualizador de validação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans (execução **nativa**, na sessão principal). **Proibido usar subagentes** (Agent, Workflow, subagent-driven-development) — decisão do dono do projeto. Passos em checkbox (`- [ ]`).

**Objetivo:** `npm run assets` baixa os modelos do Z-Anatomy, converte todos os ~3.930 objetos anatômicos em GLB comprimidos por chunk (com LOD) e gera `structures.json`; um visualizador simples mostra o corpo inteiro alinhado para validação.

**Arquitetura:** Três estágios desacoplados por arquivos: (1) `fetch.ts` baixa do GitHub só o necessário para `vendor/z-anatomy/`; (2) um script Python roda no Blender headless **uma vez por FBX** (cena limpa a cada execução, evita sufixos `.001`) e grava `build/raw/<system>.glb` + `<system>.nodes.json`; (3) scripts Node/TypeScript com `gltf-transform` juntam tudo, classificam, fatiam em chunks, geram LOD, comprimem (meshopt + quantize) e escrevem `public/models/` e `public/data/`. O visualizador (Vite + Svelte 5 + Three WebGL) só lê esses arquivos.

**Stack:** Node 26, TypeScript ~5.9 (strict), tsx 4.23, Vite 8, Svelte 5.58, Three 0.187, @gltf-transform/core|functions|extensions 4.5, meshoptimizer 1.3, papaparse 5.7, Vitest 5, Playwright 1.65, Blender 4.5.10 LTS.

**Spec (design):** `docs/superpowers/specs/2026-11-19-atlas-anatomia-3d-design.md` + `ATLAS_ANATOMIA_3D.md` (§2, §5, §10).

## Roteiro dos planos

| Plano | Entrega | Escrito quando |
|---|---|---|
| **1 (este)** | Setup, pipeline completo, visualizador de validação | agora |
| 2 | Motor: spike WebGPU, BatchedMesh, streaming por camada, LOD, GPU picking, hover (aumento/realce) | ao fim do Plano 1 (depende dos dados reais e do relatório de assets) |
| 3 | Visual: materiais TSL por tecido, texturas triplanares KTX2, HDRI, ambiente futurista, pós Ultra | ao fim do Plano 2 |
| 4 | UI + conteúdo: caixa de hover, painel, níveis de navegação, `content-parents.json`, N1 lote 1, descrições, créditos | ao fim do Plano 3 |

## Restrições globais

- Raiz do projeto: `D:\IA\projetos\Medicine`. Fonte: `https://github.com/LluisV/Z-Anatomy`, branch `PC-Version`.
- Blender: `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`, sobrescrevível por `BLENDER_PATH`. Sempre chamado com `spawn(path, args[])` (caminho com espaços).
- FBX de origem (em `Resources/Models/FBX/`): `SkeletalSystem100`, `MuscularSystem100`, `CardioVascular41`, `NervousSystem100`, `Joints100`, `Regions of human body100`, `LymphoidOrgans100`, `VisceralSystem100`, `References100`.
- Unidades: metros; Blender é Z-up, glTF é Y-up (`export_yup=True`: (x,y,z)→(x,z,−y)). Corpo tem ~1,79 m de altura no eixo Y do glTF.
- Excluir da anatomia: objetos `.j`/`.i` (rótulos, posição vai para `labels.json`), `Cross Section X|Y|Z*` (3 por arquivo) e meshes sem polígonos.
- Nome exibido: remover `.t`, `.s`, `.g`, `.l`, `.r`, `.j`, `.i` e sufixo Blender `\.\d{3}$`; `(Nome)` = variante anatômica.
- Contagem esperada de estruturas reais: **~3.933** (spec ~3.960 menos 27 planos de corte). Divergência > 1% falha o pipeline com explicação no relatório. Valores medidos: Lymphoid **164**, Regions **256**.
- Orçamento de download (comprimido), medido **só no LOD0** (é o que carrega para a vista padrão; LOD1/2 são extras locais): alvo **< 40 MB**, limite **< 70 MB**. Estourar gera **aviso** no relatório, não falha (site local, qualidade Ultra). Chunks alvo **1–6 MB**.
- LOD: LOD0 = original, LOD1 ≈ **50%**, LOD2 ≈ **18%** dos triângulos; estruturas minúsculas (diagonal da bbox < **0,015 m**) só LOD0 + LOD2.
- Licença: `CC-BY-SA-4.0` padrão; peças NC marcadas `nonCommercial: true`. Arquivos gerados (`public/models`, `public/data`, `build/`, `vendor/`) **fora do git** — reproduzíveis por `npm run assets`.
- Commits: o projeto vira repositório git na Task 1; commit ao fim de cada task.

## Foco de revisão

1. **Nome cru repetido entre sistemas** (ex.: mesma estrutura em Muscular e Joints) → ids únicos e estáveis (`<slug>` e, em colisão, `<slug>--<system>`), nunca sobrescrever. Teste na Task 6.
2. **Sufixo `.001` do Blender** em nomes → removido do nome exibido e do id. Teste na Task 3.
3. **Mesh que é pai de mesh** (`Frontal region.l` → `Eyebrow.l`) e **empty `.t` com filhos** (`Cheek.t`) → ambos viram nós da hierarquia; o mesh-pai continua sendo estrutura; `.t` vira grupo com nome limpo. Teste na Task 6.
4. **Download interrompido / arquivo corrompido** → `fetch` confere o SHA-1 de blob git e baixa de novo; nunca segue com arquivo parcial. Teste na Task 2.
5. **Nomes com parênteses, barras, acentos ou caracteres inválidos no Windows** → slug ASCII estável; nomes de arquivo de chunk só `[a-z0-9-]`. Teste na Task 3.

---

## Estrutura de arquivos

```
package.json, tsconfig.json, vite.config.ts, vitest.config.ts, playwright.config.ts, .gitignore
CREDITS.md                         # atribuições obrigatórias
docs/DECISIONS.md                  # registro de decisões
tools/pipeline/
  config.ts                        # caminhos, lista de FBX, constantes (LOD, orçamentos)
  fetch.ts                         # baixa do GitHub → vendor/z-anatomy
  names.ts                         # parse de nomes e slugs
  layers-csv.ts                    # lê Resources/Layers/Collections - *.csv
  classify.ts                      # system → layer → tissue
  chunks.ts                        # atribuição de chunk por camada + região
  licenses.ts                      # regras de licença/NC
  build-structures.ts              # junta nodes.json + CSV + classify → Structure[]
  optimize.ts                      # gltf-transform: split por chunk, LOD, meshopt
  report.ts                        # assets-report.md + validações
  run.ts                           # orquestra `npm run assets`
  blender/export_system.py         # roda dentro do Blender, 1 FBX por execução
  types.ts                         # tipos compartilhados (RawNode, Structure, ...)
tests/pipeline/*.test.ts
src/
  main.ts, App.svelte
  viewer/debug-viewer.ts           # Three WebGL, carrega chunks LOD0
  viewer/tissue-colors.ts
tests/e2e/viewer.spec.ts
```

---

### Task 1: Scaffold do projeto

**Arquivos:**
- Criar: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `index.html`, `src/main.ts`, `src/App.svelte`, `CREDITS.md`, `docs/DECISIONS.md`, `tests/pipeline/smoke.test.ts`

**Interfaces:**
- Produz: scripts npm `dev`, `build`, `test` (`vitest run`), `test:e2e` (`playwright test`), `assets` (`tsx tools/pipeline/run.ts`), `check` (`svelte-check && tsc --noEmit`).

- [ ] **Passo 1:** `git init` na raiz; `.gitignore` com `node_modules/`, `vendor/`, `build/`, `public/models/`, `public/data/`, `dist/`, `test-results/`, `playwright-report/`.
- [ ] **Passo 2:** Criar o projeto Vite + Svelte 5 + TS strict manualmente (sem template interativo) e instalar as versões do Tech Stack.
- [ ] **Passo 3:** Teste `tests/pipeline/smoke.test.ts`: `expect(1 + 1).toBe(2)` — só valida o runner.
- [ ] **Passo 4:** Rodar `npm test` → PASS; `npm run check` → 0 erros; `npm run dev` abre página com o título "Atlas Anatomia 3D".
- [ ] **Passo 5:** `CREDITS.md` com as atribuições verbatim: "BodyParts3D, The Database Center for Life Science, CC BY-SA 2.1 Japan", "Z-Anatomy, The open source atlas of anatomy, CC BY-SA 4.0", e "Textos derivados da Wikipédia, CC BY-SA". `docs/DECISIONS.md` com as decisões da §5.3 do design (uma linha cada).
- [ ] **Passo 6:** Commit `chore: scaffold Vite + Svelte 5 + TS + Vitest`.

---

### Task 2: `fetch.ts` — download seletivo do GitHub

**Arquivos:**
- Criar: `tools/pipeline/config.ts`, `tools/pipeline/fetch.ts`, `tests/pipeline/fetch.test.ts`

**Interfaces:**
- Produz:
  - `config.ts`: `ROOT`, `VENDOR_DIR = 'vendor/z-anatomy'`, `BUILD_DIR = 'build'`, `FBX_FILES: { system: SystemId; file: string }[]`, `type SystemId = 'skeletal'|'muscular'|'cardiovascular'|'nervous'|'joints'|'regions'|'lymphoid'|'visceral'|'references'`, constantes de LOD e orçamento da seção Global Constraints.
  - `selectFiles(tree: TreeEntry[]): TreeEntry[]` — mantém: os 9 FBX em `Resources/Models/FBX/`, `Resources/Layers/Collections - *.csv`, `Z-Anatomy PC/Assets/Definitions/*.txt`, `Resources/Blender scripts/*.py`, `Z-Anatomy PC/Assets/Scripts/Utils/StaticMethods.cs`, `Z-Anatomy PC/Assets/Scripts/Base/Settings.cs`, `README.md`.
  - `gitBlobSha1(buf: Buffer): string` — `sha1("blob " + len + "\0" + conteúdo)`.
  - `fetchAll(opts?: { concurrency?: number }): Promise<{ downloaded: number; skipped: number }>` — árvore via `https://api.github.com/repos/LluisV/Z-Anatomy/git/trees/PC-Version?recursive=1` (usar `GITHUB_TOKEN` se existir), arquivos via `raw.githubusercontent.com`; pula arquivo cujo SHA local == `entry.sha`; após baixar, confere SHA e tenta de novo até 3× antes de falhar.

- [ ] **Passo 1: Testes que falham**

```ts
test('gitBlobSha1 bate com git hash-object', () => {
  expect(gitBlobSha1(Buffer.from('hello\n'))).toBe('ce013625030ba8dba906f756967f9e9ca394464a');
});
test('selectFiles pega os 9 FBX, CSVs e definições e ignora o resto', () => {
  const tree = [
    { path: 'Resources/Models/FBX/LymphoidOrgans100.fbx', type: 'blob', sha: 'a', size: 1 },
    { path: 'Z-Anatomy PC/Assets/Models/1.0 Models/LymphoidOrgans100.fbx', type: 'blob', sha: 'b', size: 1 },
    { path: 'Resources/Layers/Collections - Skin.csv', type: 'blob', sha: 'c', size: 1 },
    { path: 'Z-Anatomy PC/Assets/Definitions/Liver.txt', type: 'blob', sha: 'd', size: 1 },
    { path: 'Z-Anatomy PC/Assets/Models/Gizmos/gizmo.fbx', type: 'blob', sha: 'e', size: 1 },
  ];
  expect(selectFiles(tree).map(e => e.sha)).toEqual(['a', 'c', 'd']);
});
test('fetch rebaixa arquivo com SHA divergente', async () => { /* fetch mockado: 1ª resposta corrompida, 2ª correta → arquivo final com SHA certo, 2 chamadas */ });
```

- [ ] **Passo 2:** `npm test -- fetch` → FAIL (funções não existem).
- [ ] **Passo 3:** Implementar `config.ts` e `fetch.ts` conforme Interfaces (`fetch` global do Node, concorrência padrão 8).
- [ ] **Passo 4:** `npm test -- fetch` → PASS.
- [ ] **Passo 5:** Rodar `npx tsx tools/pipeline/fetch.ts` → `vendor/z-anatomy/Resources/Models/FBX/` contém 9 FBX (~222 MB) e `Definitions/` contém 3.761 `.txt`; segunda execução imprime `downloaded: 0`.
- [ ] **Passo 6:** Commit `feat(pipeline): download seletivo do Z-Anatomy com verificação SHA`.

---

### Task 3: `names.ts` — nomes e slugs

**Arquivos:**
- Criar: `tools/pipeline/names.ts`, `tools/pipeline/types.ts`, `tests/pipeline/names.test.ts`

**Interfaces:**
- Produz:
  - `type Side = 'l' | 'r' | null`; `type NameKind = 'structure' | 'label' | 'group' | 'cross-section'`
  - `parseName(raw: string): { rawName: string; base: string; display: string; side: Side; kind: NameKind; isVariant: boolean }` — `rawName` = entrada sem `\.\d{3}$`; `base` = sem nenhum sufixo (chave para definições/CSV); `display` = `base` sem parênteses externos.
  - `slugify(base: string, side: Side): string` — NFD, remove acentos, minúsculas, não-alfanumérico → `-`, colapsa `-`, apara; acrescenta `-l`/`-r`. Saída casa `/^[a-z0-9]+(-[a-z0-9]+)*$/`.

- [ ] **Passo 1: Testes que falham**

```ts
test.each([
  ['Femur.l',                    { base: 'Femur', side: 'l', kind: 'structure', isVariant: false }],
  ['Thymus.j',                   { base: 'Thymus', kind: 'label' }],
  ['Thymus.g',                   { base: 'Thymus', kind: 'group' }],
  ['Cheek.t',                    { base: 'Cheek', kind: 'structure' }],  // grupo vs estrutura decidido pelo tipo do nó (Task 6)
  ['(Anterior tibial node).r',   { base: '(Anterior tibial node)', display: 'Anterior tibial node', side: 'r', isVariant: true }],
  ['Cross Section X.004',        { kind: 'cross-section' }],
  ['Frontal region.l.001',       { rawName: 'Frontal region.l', base: 'Frontal region', side: 'l' }],
  ['Pancreatic impression of spleen.i', { kind: 'label' }],
])('parseName(%s)', (raw, expected) => expect(parseName(raw)).toMatchObject(expected));

test('slugify', () => {
  expect(slugify('Femur', 'l')).toBe('femur-l');
  expect(slugify('(Accessory pancreas)', null)).toBe('accessory-pancreas');
  expect(slugify('Ramo / ântero-lateral: C1', null)).toBe('ramo-antero-lateral-c1');
});
```

- [ ] **Passo 2:** `npm test -- names` → FAIL.
- [ ] **Passo 3:** Implementar. `.g` → `kind: 'group'`; `.t`/`.s` são só removidos do nome (`kind: 'structure'`) — quem decide grupo vs estrutura pelo tipo do nó (EMPTY/MESH) é a Task 6.
- [ ] **Passo 4:** `npm test -- names` → PASS.
- [ ] **Passo 5:** Commit `feat(pipeline): parse de nomes Z-Anatomy e slugs`.

---

### Task 4: Exportação no Blender (um FBX por execução)

**Arquivos:**
- Criar: `tools/pipeline/blender/export_system.py`, `tools/pipeline/blender-run.ts`, `tests/pipeline/blender.test.ts`

**Interfaces:**
- Consome: `FBX_FILES`, `VENDOR_DIR`, `BUILD_DIR` (Task 2).
- Produz:
  - CLI: `blender -b --factory-startup -P export_system.py -- <fbx> <system> <outDir>` grava `<outDir>/<system>.glb` e `<outDir>/<system>.nodes.json`.
  - `nodes.json`: `{ system, nodes: RawNode[], labels: { name: string; position: [number,number,number] }[] }`, com `RawNode = { key: string; parentKey: string | null; name: string; type: 'MESH' | 'EMPTY'; bbox: [[n,n,n],[n,n,n]] | null; tris: number; verts: number; hasUV: boolean }` — **`key` = nome exato do objeto no Blender, idêntico ao `node.name` no GLB** (pode ter `.004`; já vem assim no FBX); é a chave de ligação GLB↔JSON e de pai/filho. `name` = só informativo (o parse é da Task 3). Coordenadas já em Y-up (mesma conversão do exportador).
  - `runBlender(fbxPath: string, system: SystemId, outDir: string): Promise<void>` (rejeita com stderr se exit ≠ 0).
- Comportamento do script: `read_factory_settings(use_empty=True)` → `import_scene.fbx` → para cada `.j/.i`: registra posição, **desparenta os filhos mantendo a transformação de mundo** (`matrix_world` preservado) e apaga; apaga `Cross Section*` e meshes sem polígonos; apaga EMPTYs sem nenhum MESH descendente; `transform_apply` em tudo; exporta GLB com `export_format='GLB'`, `export_yup=True`, `export_apply=True`, `export_materials='NONE'`, `export_extras=False`, `export_normals=True`, `export_texcoord=False`.

- [ ] **Passo 1: Teste de integração que falha** (`blender.test.ts`, timeout 120 s; pula se o Blender não existir)

```ts
test('LymphoidOrgans: 164 estruturas, zero rótulos, corpo em pé em Y', async () => {
  await runBlender(fbx('LymphoidOrgans100.fbx'), 'lymphoid', tmp);
  const j = JSON.parse(readFileSync(join(tmp, 'lymphoid.nodes.json'), 'utf8'));
  const meshes = j.nodes.filter((n: RawNode) => n.type === 'MESH');
  expect(meshes).toHaveLength(164);
  expect(j.nodes.some((n: RawNode) => /\.(j|i)(\.\d{3})?$/.test(n.key))).toBe(false);
  const keys = new Set(j.nodes.map((n: RawNode) => n.key));
  expect(j.nodes.every((n: RawNode) => n.parentKey === null || keys.has(n.parentKey))).toBe(true);
  const glbNames = (await new NodeIO().read(join(tmp, 'lymphoid.glb'))).getRoot().listNodes().map(n => n.getName());
  for (const m of meshes) expect(glbNames).toContain(m.key);   // chave de ligação GLB↔JSON
  expect(j.labels.length).toBe(56);
  const maxY = Math.max(...meshes.map((n: RawNode) => n.bbox![1][1]));
  expect(maxY).toBeGreaterThan(1.5); expect(maxY).toBeLessThan(1.9);
  expect(existsSync(join(tmp, 'lymphoid.glb'))).toBe(true);
});
```

- [ ] **Passo 2:** `npm test -- blender` → FAIL.
- [ ] **Passo 3:** Implementar `export_system.py` e `blender-run.ts` conforme Interfaces.
- [ ] **Passo 4:** `npm test -- blender` → PASS.
- [ ] **Passo 5:** Rodar para os 9 FBX (3 processos em paralelo) e conferir: soma dos MESH ≈ 3.933 (±1%), e as bboxes de todos os sistemas se sobrepõem (min/max de Y de esqueleto e músculos diferem < 5 cm). Registrar os números por sistema em `docs/DECISIONS.md`.
- [ ] **Passo 6:** Script `tools/pipeline/dump-names.ts` grava `build/names-<system>.txt` com a árvore (grupos e meshes, indentada) de cada sistema. **Ler os 9 arquivos** antes da Task 6: anotar em `docs/DECISIONS.md` os nomes dos grupos que identificam coração, encéfalo, olho, cabelo e os termos que quebram as regex (ex.: "sinus" em ossos, "ventricle" no encéfalo, "artery" em nomes de forames/sulcos ósseos).
- [ ] **Passo 7:** Commit `feat(pipeline): exportação Blender headless por sistema`.

---

### Task 5: `layers-csv.ts` — coleções do Z-Anatomy

**Arquivos:**
- Criar: `tools/pipeline/layers-csv.ts`, `tests/pipeline/layers-csv.test.ts`

**Interfaces:**
- Produz: `parseCollectionCsv(collection: string, csvText: string): Map<string, { collection: string; subgroup: string }>` (chave = `rawName` com lado, ex.: `Eyebrow.r`); `loadAllCollections(dir: string): Map<string, {collection; subgroup}[]>` (um nome pode estar em várias coleções). Formato: a 1ª linha são os subgrupos (colunas); cada célula não vazia abaixo é um nome cru.

- [ ] **Passo 1: Teste que falha**

```ts
const csv = 'Skin-1,Skin-2\nEyebrow.r,Lesser supraclavicular fossa.r\nEyebrow.l,\n';
test('coluna = subgrupo, células vazias ignoradas', () => {
  const m = parseCollectionCsv('Skin', csv);
  expect(m.get('Eyebrow.l')).toEqual({ collection: 'Skin', subgroup: 'Skin-1' });
  expect(m.get('Lesser supraclavicular fossa.r')?.subgroup).toBe('Skin-2');
  expect(m.size).toBe(3);
});
```

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar com `papaparse` (`header: false`, `skipEmptyLines: true`), aparando espaços. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(pipeline): leitura das coleções CSV`.

---

### Task 6: `classify.ts` + `build-structures.ts` — o contrato `structures.json`

**Arquivos:**
- Criar: `tools/pipeline/classify.ts`, `tools/pipeline/licenses.ts`, `tools/pipeline/build-structures.ts`, `tests/pipeline/classify.test.ts`, `tests/pipeline/build-structures.test.ts`
- Alterar: `tools/pipeline/types.ts`

**Interfaces:**
- Consome: `parseName`, `slugify` (Task 3), `RawNode` (Task 4), `loadAllCollections` (Task 5).
- Produz:
  - `type Layer = 'skin'|'muscles'|'skeleton'|'joints'|'organs'|'arteries'|'veins'|'heart'|'brain'|'nerves'|'lymph'|'references'` (a pele **são** os ~256 retalhos do sistema `regions`; o invólucro soldado sem costuras fica para o Plano 3)
  - `const ALL_TISSUES = ['skin','hair','muscle','tendon','fascia','ligament','bone','cartilage','joint-capsule','liver','spleen','kidney','lung','gut','stomach','organ','gland','heart','brain','eye','artery','vein','nerve','lymph','reference'] as const; type Tissue = typeof ALL_TISSUES[number]` (em `types.ts`)
  - `classify(system: SystemId, base: string, ancestry: string[], collections: {collection; subgroup}[]): { layer: Layer; tissue: Tissue }` — `ancestry` = nomes-base dos ancestrais, do pai à raiz. **O sistema decide a camada; regex só refina o tecido dentro do conjunto permitido daquele sistema** (nunca cruza sistemas):

    | Sistema | Camada | Tecidos permitidos (refino por regex no nome; padrão em **negrito**) |
    |---|---|---|
    | skeletal | skeleton | **bone**, cartilage (`/cartilage\|costal cartilage/`) |
    | muscular | muscles | **muscle**, tendon (`/tendon\|aponeurosis/`), fascia (`/fascia\|retinaculum\|sheath/`) |
    | cardiovascular | arteries / veins / heart | camada `heart` se algum ancestral ou o nome casa o grupo do coração identificado no Passo 6 da Task 4 (ex.: `Heart.g`) → **heart**; senão `veins` se coleção Veins ou `/\bvein\|vena\|venous\|sinus\b/` → **vein**; senão `arteries` → **artery** |
    | nervous | brain / nerves | camada `brain` se algum ancestral é o grupo do encéfalo/medula identificado no Passo 6 (ex.: `Brain.g`, `Encephalon.g`, `Spinal cord.g`) → **brain**; senão `nerves` → **nerve** |
    | visceral | organs | **organ**, liver, lung, stomach, gut, kidney, spleen, gland, eye — regex da lista abaixo, **hair antes de eye** |
    | joints | joints | **ligament**, cartilage (`/cartilage\|meniscus\|disc\|labrum/`), joint-capsule (`/capsule/`) |
    | regions | skin | **skin**, hair (`/hair\|eyelash\|eyebrow hairs/`) |
    | lymphoid | lymph | **lymph** |
    | references | references | **reference** |

    Regex de órgãos (visceral): liver `/liver\|hepatic segment/`, lung `/lung\|bronch/`, stomach `/stomach/`, gut `/colon\|jejunum\|ileum\|duodenum\|intestine\|caecum\|cecum\|appendix\|rectum\|oesophagus\|esophagus/`, kidney `/kidney\|renal/`, spleen `/spleen/`, gland `/gland\|thyroid\|pancreas\|prostate\|testis\|ovary/`, eye `/eyeball\|\beye\b\|lens\|retina\|cornea/`. A regex também é testada contra os ancestrais (ex.: `Segment IV` dentro de `Liver.g`). Ajustar esta tabela com as anotações do Passo 6 da Task 4 **antes** de escrever os testes.
  - `licenseFor(system: SystemId, base: string, ancestry: string[]): { license: string; nonCommercial: boolean; credit?: string }` — `/inner ear|cochlea|semicircular|vestibul/i` no nome ou nos ancestrais → `CC-BY-NC-SA-4.0` (Dundee), NC; regras adicionais tiradas do `README.md` baixado (rim de lissiecowley = `CC-BY-NC-4.0` se identificável por nome; se não, registrar "não identificado" no relatório).
  - `buildStructures(systems: { system: SystemId; nodes: RawNode[] }[], collections): Structure[]` com `Structure = { id; sourceKey: string; rawName; display; base; system; layer; tissue; side; isVariant; isGroup; parent: string | null; children: string[]; bbox; center; tris; hasUV; license; nonCommercial; chunk: string; lods: number[] }` — `sourceKey = RawNode.key` (usado pela Task 8 para achar o nó no GLB do sistema); hierarquia montada por `key`/`parentKey`; `isGroup = type === 'EMPTY'`; ids: `slugify(base, side)`, colisão → `${id}--${system}`, nova colisão → sufixo numérico `--2`; `chunk` preenchido pela Task 7 (aqui `''`); grupos não têm `chunk`/`lods`.

- [ ] **Passo 1: Testes que falham**

```ts
// Nomes de grupos (Heart, Brain, Liver) confirmados no Passo 6 da Task 4; troque pelos reais se diferirem.
test.each([
  ['skeletal', 'Femur', [], [], { layer: 'skeleton', tissue: 'bone' }],
  ['skeletal', 'Sphenoidal sinus', [], [], { layer: 'skeleton', tissue: 'bone' }],          // "sinus" não vira veia
  ['cardiovascular', 'Abdominal aorta', [], [], { layer: 'arteries', tissue: 'artery' }],
  ['cardiovascular', 'Great saphenous vein', [], [], { layer: 'veins', tissue: 'vein' }],
  ['cardiovascular', 'Left ventricle', ['Heart'], [], { layer: 'heart', tissue: 'heart' }],  // decide pelo ancestral
  ['visceral', 'Segment IV', ['Liver'], [], { layer: 'organs', tissue: 'liver' }],
  ['nervous', 'Lateral ventricle', ['Brain'], [], { layer: 'brain', tissue: 'brain' }],
  ['nervous', 'Angular gyrus', ['Brain'], [], { layer: 'brain', tissue: 'brain' }],
  ['nervous', 'Sciatic nerve', ['Nerves of lower limb'], [], { layer: 'nerves', tissue: 'nerve' }],
  ['regions', 'Eyelashes', ['Hairs'], [], { layer: 'skin', tissue: 'hair' }],              // hair antes de eye
  ['regions', 'Eyebrow', [], [{ collection: 'Skin', subgroup: 'Skin-1' }], { layer: 'skin', tissue: 'skin' }],
])('classify(%s, %s)', (sys, base, anc, cols, exp) =>
  expect(classify(sys as SystemId, base, anc, cols)).toEqual(exp));

test('ids únicos em colisão entre sistemas', () => {
  const s = buildStructures([
    { system: 'muscular', nodes: [mesh('Iliotibial tract.l')] },
    { system: 'joints',   nodes: [mesh('Iliotibial tract.l')] },
  ], new Map());
  expect(s.map(x => x.id)).toEqual(['iliotibial-tract-l', 'iliotibial-tract-l--joints']);
});
test('mesh-pai e empty .t viram hierarquia', () => {
  const s = buildStructures([{ system: 'regions', nodes: [
    empty('Regions of face.g', null), mesh('Buccal region.r', 'Regions of face.g'),
    empty('Cheek.t', 'Buccal region.r'), mesh('Cheek', 'Cheek.t'),
  ] }], new Map());
  const byId = Object.fromEntries(s.map(x => [x.id, x]));
  const buccal = byId['buccal-region-r'];
  expect(buccal.isGroup).toBe(false);                 // mesh-pai continua estrutura
  expect(buccal.children).toHaveLength(1);
  const cheekGroup = byId[buccal.children[0]];
  expect(cheekGroup.isGroup).toBe(true);              // empty .t vira grupo
  const cheekMesh = s.find(x => !x.isGroup && x.base === 'Cheek')!;
  expect(cheekMesh.parent).toBe(cheekGroup.id);
  expect(cheekMesh.id).not.toBe(cheekGroup.id);       // colisão de id resolvida
});
test('rótulos nunca entram', () => {
  const s = buildStructures([{ system: 'lymphoid', nodes: [mesh('Thymus.j')] }], new Map());
  expect(s).toHaveLength(0);
});
```

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(pipeline): classificação por camada/tecido e structures.json`.

---

### Task 7: `chunks.ts` — fatiamento para streaming

**Arquivos:**
- Criar: `tools/pipeline/chunks.ts`, `tests/pipeline/chunks.test.ts`

**Interfaces:**
- Consome: `Structure` (Task 6).
- Produz: `chunkFor(s: Pick<Structure,'layer'|'center'>): string` e `assignChunks(structures: Structure[]): void` (preenche `chunk` das não-grupo).
- Regras: camadas **fatiadas por região** = `muscles`, `skeleton`, `arteries`, `veins`, `nerves` → `<layer>-<region>`; demais camadas = um chunk `<layer>` (`skin`, `joints`, `organs`, `heart`, `brain`, `lymph`, `references`). Região pelo `center` (Y-up, metros): `head` se y > 1,45; `lower-limb` se y < 0,85; `upper-limb` se 0,85 ≤ y ≤ 1,45 e |x| > 0,19; senão `trunk`. Se após a Task 8 algum chunk passar de 6 MB, a regra é ajustada aqui (registrar em DECISIONS.md).

- [ ] **Passo 1: Testes que falham**

```ts
test.each([
  [{ layer: 'muscles',  center: [0, 1.6, 0] },  'muscles-head'],
  [{ layer: 'muscles',  center: [0.3, 1.2, 0] }, 'muscles-upper-limb'],
  [{ layer: 'skeleton', center: [0.1, 0.4, 0] }, 'skeleton-lower-limb'],
  [{ layer: 'arteries', center: [0.05, 1.1, 0] },'arteries-trunk'],
  [{ layer: 'organs',   center: [0, 1.1, 0] },   'organs'],
  [{ layer: 'brain',    center: [0, 1.7, 0] },   'brain'],
])('chunkFor', (s, exp) => expect(chunkFor(s as any)).toBe(exp));
```

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(pipeline): atribuição de chunks`.

---

### Task 8: `optimize.ts` — GLB por chunk com LOD e meshopt

**Arquivos:**
- Criar: `tools/pipeline/optimize.ts`, `tests/pipeline/optimize.test.ts`

**Interfaces:**
- Consome: `build/raw/<system>.glb`, `Structure[]` com `chunk`.
- Produz: `public/models/<chunk>.lod0.glb`, `<chunk>.lod1.glb`, `<chunk>.lod2.glb`; cada mesh vira um nó com `node.name = structure.id` e `extras = { id }`; preenche `structure.lods` com os triângulos de cada LOD gerado (`[t0, t1, t2]` ou `[t0, t2]` para minúsculas). Função: `optimizeAll(structures: Structure[], rawDir: string, outDir: string): Promise<{ chunk: string; lod: number; bytes: number; tris: number }[]>`.
- Pipeline por chunk (gltf-transform): montar `Document` com os nós do chunk (achados no GLB do sistema por `node.getName() === structure.sourceKey`, copiados com matrizes já aplicadas e renomeados para `structure.id`) → `dedup()` → `weld()` → `prune()` → para LOD1/LOD2 `simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01, lockBorder: true })` (registrar no relatório a razão realmente atingida por chunk; aviso se LOD2 ficar > 30% do LOD0) → `reorder({ encoder: MeshoptEncoder })` → `quantize()` → `meshopt({ encoder: MeshoptEncoder, level: 'high' })` → escrever com `EXTMeshoptCompression` registrado.

- [ ] **Passo 1: Teste que falha** (documento sintético com 2 esferas nomeadas `a`, `b`, uma com diagonal < 0,015 m)

```ts
test('LOD reduz triângulos, preserva nomes e pula LOD1 de minúsculas', async () => {
  const res = await optimizeAll(fakeStructures, fakeRawDir, tmp);
  const lod0 = await io.read(join(tmp, 'organs.lod0.glb'));
  expect(lod0.getRoot().listNodes().map(n => n.getName()).sort()).toEqual(['a', 'b']);
  expect(fakeStructures[0].lods[1]).toBeLessThanOrEqual(fakeStructures[0].lods[0] * 0.55);
  expect(fakeStructures[1].lods).toHaveLength(2);
  expect(lod0.getRoot().listExtensionsUsed().map(e => e.extensionName)).toContain('EXT_meshopt_compression');
});
```

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(pipeline): chunks GLB com LOD, quantização e meshopt`.

---

### Task 9: `run.ts` + `report.ts` — `npm run assets` de ponta a ponta

**Arquivos:**
- Criar: `tools/pipeline/run.ts`, `tools/pipeline/report.ts`, `tests/pipeline/report.test.ts`

**Interfaces:**
- Consome: tudo acima.
- Produz: `public/data/structures.json` (`Structure[]`), `public/data/labels.json` (`{ id, system, position }[]`), `public/data/licenses.json` (`{ [id]: { license, nonCommercial, credit? } }`), `public/data/manifest.json` (`{ chunks: { name, layer, lods: { lod, file, bytes, tris }[] }[], totalBytes }`), `assets-report.md`.
- `validate(structures, manifest, expected = 3933): string[]` — erros: contagem fora de ±1%; qualquer `rawName` terminando em `.j`/`.i`; id duplicado; estrutura não-grupo sem `chunk`. Avisos (não falham): bytes de LOD0 > 40 MB (alvo) ou > 70 MB (limite); chunk fora de 1–6 MB; LOD2 > 30% do LOD0. O relatório traz também a tabela **sistema × camada × tecido** (contagens) para achar classificações erradas.
- `run.ts`: fetch → Blender (3 em paralelo; pula sistema se `.glb`+`.nodes.json` mais novos que o FBX) → buildStructures → assignChunks → optimizeAll → escreve dados → `validate` → `assets-report.md` (tabela por sistema: estruturas, triângulos, por chunk/LOD: bytes e tris, avisos, licenças NC encontradas); sai com código 1 se houver erros.

- [ ] **Passo 1: Testes que falham**

```ts
test('validate acusa rótulo e duplicata; orçamento não é erro', () => {
  const errs = validate([s('a'), s('a'), s('Thymus.j')], { chunks: [], totalBytes: 71e6 }, 3);
  expect(errs.join('\n')).toMatch(/duplicad/); expect(errs.join('\n')).toMatch(/\.j/);
  expect(errs.join('\n')).not.toMatch(/MB/);   // orçamento é só aviso
});
test('validate aceita contagem dentro de 1%', () => {
  expect(validate(Array.from({ length: 3910 }, (_, i) => s('x' + i)), { chunks: [], totalBytes: 1 }, 3933)).toEqual([]);
});
```

- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** `npm run assets` do zero (apagar `build/` e `public/models|data`) → exit 0; `assets-report.md` mostra ~3.933 estruturas e total comprimido. Se > 40 MB ou chunk > 6 MB, ajustar regras (Task 7) / LOD e registrar em DECISIONS.md.
- [ ] **Passo 6:** Commit `feat(pipeline): npm run assets ponta a ponta com relatório e validação` (sem os arquivos gerados).

---

### Task 10: Visualizador de validação

**Arquivos:**
- Criar: `src/viewer/debug-viewer.ts`, `src/viewer/tissue-colors.ts`, `playwright.config.ts`, `tests/pipeline/tissue-colors.test.ts`, `tests/e2e/viewer.spec.ts`
- Alterar: `src/App.svelte`, `src/main.ts`

**Interfaces:**
- Consome: `public/data/manifest.json`, `structures.json`, `public/models/*.lod0.glb`.
- Produz: `tissueColor(t: Tissue): number` (hex, cores da spec §6.1: osso marfim `0xe8dcc4`, músculo `0x8e1b1b`, artéria `0xd0182a`, veia `0x3b3fa8`, nervo `0xf2d27a`, linfa `0x9bbf4a`, fígado `0x6e1f1a`, pulmão `0xe59a9a`, intestino `0xe8957f`, cérebro `0xd9a8a0`, pele `0xd9a383`, cartilagem `0x9fb4c7`, ligamento/tendão `0xeee8dc`, demais órgãos `0xb5524a`); `startDebugViewer(canvas: HTMLCanvasElement): Promise<{ structureCount: number }>`.
- Visualizador: `WebGLRenderer` + `OrbitControls` (damping) + `GLTFLoader` com `MeshoptDecoder`; `MeshStandardMaterial` por tecido; camada `skin` (os retalhos do sistema regions) a 15% de opacidade; checkbox por camada; hover por raycast simples mostrando `display` num canto (provisório — o Plano 2 troca por GPU picking); `window.__atlas = { structureCount, loadedChunks }` para o teste e2e. Aviso médico e créditos no rodapé.

- [ ] **Passo 1: Testes que falham**

```ts
// tissue-colors.test.ts
test('toda Tissue tem cor', () => { for (const t of ALL_TISSUES) expect(typeof tissueColor(t)).toBe('number'); });
// viewer.spec.ts
test('carrega todas as estruturas', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__atlas?.loadedChunks === (window as any).__atlas?.totalChunks, null, { timeout: 60_000 });
  const n = await page.evaluate(() => (window as any).__atlas.structureCount);
  const expected = (await (await page.request.get('/data/structures.json')).json()).filter((s: any) => !s.isGroup).length;
  expect(n).toBe(expected);
});
```

- [ ] **Passo 2:** `npm test` e `npm run test:e2e` → FAIL.
- [ ] **Passo 3:** Implementar.
- [ ] **Passo 4:** Ambos → PASS.
- [ ] **Passo 5: Validação visual (critério da spec §5.2):** abrir no navegador embutido, capturar frente, perfil e costas com pele a 15% e salvar em `docs/visual/plano1-alinhamento-{frente,perfil,costas}.png`. Conferir: esqueleto dentro dos músculos, órgãos dentro da caixa torácica, nada deslocado, e **os retalhos de pele cobrem o corpo todo** (anotar buracos em DECISIONS.md para o invólucro do Plano 3). Mostrar as imagens ao dono.
- [ ] **Passo 6:** Commit `feat(viewer): visualizador de validação com todas as estruturas`.

---

## Encerramento do Plano 1

- [ ] `npm test`, `npm run check`, `npm run test:e2e` → tudo PASS.
- [ ] `assets-report.md` revisado: contagem, tamanhos, avisos, licenças NC.
- [ ] `docs/DECISIONS.md` atualizado com números reais e ajustes.
- [ ] Escrever o Plano 2 (motor) com base nos dados reais.
