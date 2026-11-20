# Atlas Anatomia 3D — Plano 3: Visual, temas e modos

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans (execução **nativa**). **Proibido usar subagentes.** Passos em checkbox (`- [ ]`).

**Objetivo:** dar ao atlas o visual final — ambiente com **tema claro (padrão) e tema escuro holográfico** trocáveis, tecidos realistas e úmidos, sombras, oclusão de ambiente e três modos de visualização — sem perder o hover nem os 60 FPS.

**Arquitetura:** toda a aparência vem de dois conjuntos de dados puros: `themes.ts` (cores de fundo, luzes, painéis do ambiente, contorno, brilho, interface) e `tissue-presets.ts` (cor, rugosidade, verniz úmido, relevo procedural, borda translúcida por tecido). `environment.ts` constrói o cenário a partir do tema (ambiente PMREM procedural, fundo em gradiente, plataforma, luz com sombra). `materials.ts` passa a montar os materiais a partir dos presets + tema + modo. `postfx.ts` ganha oclusão (GTAO), tom AgX, vinheta e contorno escalável. A resolução de renderização é um fator de superamostragem com teto de pixels. Trocar tema ou modo reconfigura materiais e cenário sem recarregar geometria.

**Stack:** Three 0.187 (`three/webgpu`, `three/tsl`, GTAONode, BloomNode, FXAANode), Svelte 5, Vitest, Playwright (`msedge`).

**Spec (design):** `docs/superpowers/specs/2026-11-19-atlas-anatomia-3d-design.md` (§6, §6.1) + `ATLAS_ANATOMIA_3D.md` (§6).

## Resultado do spike (20/11/2026)

Edge, RTX 5080 Laptop, **3840×2160**, todas as 3.921 estruturas, com ambiente PMREM procedural + sombra 4096 + GTAO (meia resolução) + relevo por ruído + contorno/bloom/FXAA: **7,1 ms/quadro** (≈ 140 FPS); com superamostragem 1,5× por cima (5760×3240): 9,3 ms. Detecção correta com o GTAO dentro da cadeia. Close-up conferido: intestino com brilho úmido e osso com textura porosa legíveis. Achados: pelos pubianos/cabelo são malhas grosseiras; tema quase-branco "lava" os tecidos; pele de vidro some no fundo claro; o brilho aditivo do hover quase não aparece no claro.

## O que muda em relação ao design aprovado (§6, §6.1)

| Item do design | Situação neste plano |
|---|---|
| Ambiente escuro holográfico | **Vira um de dois temas.** O dono pediu fundo mais claro: tema **claro é o padrão**, escuro fica disponível no botão. |
| HDRI de estúdio (Poly Haven) | **Substituído** por ambiente de estúdio procedural (sem download, controlável por tema). HDRI real pode entrar depois se o reflexo pedir. |
| Texturas de detalhe KTX2 / triplanar | **Substituído** por relevo procedural no shader em espaço de mundo (não depende de UV, sem arquivos). Texturas CC0 entram depois se algum tecido não convencer. |
| TAA | **Substituído** por superamostragem (até 1,5×) + FXAA: sem fantasmas, e os ids continuam exatos. |
| GTAO, bloom, sombras suaves, AgX | **Entram.** |
| SSR | **Depois.** O piso usa reflexo do ambiente + sombra. |
| Névoa volumétrica | **Depois.** Fundo em gradiente com vinheta. |
| DOF | **Plano 4** (só existe no modo foco). |
| Modos Realista / Holográfico / Atlas | **Entram.** |
| Invólucro de pele soldado | Conferir com a pele de vidro nova; se houver costura visível, registrar e manter adiado. |
| Troca de LOD | **Segue adiada:** 7,1 ms em 4K com tudo ligado. |

## Restrições globais

- Regras do Plano 2 continuam: sem MSAA; alvos `id`/`emissive` com `MaterialBlending`; material grava id inteiro ou nada. **Nenhum modo usa mistura aditiva em material detectável** (somaria ids): o modo Holográfico é feito com materiais opacos de borda luminosa.
- **Tema padrão: `claro`.** Escolha salva em `localStorage['atlas.tema']`; `?tema=escuro|claro` na URL tem prioridade.
- **Fichas de tema obrigatórias** (nada de cor fixa no código de cena/efeitos): fundo (topo/base), piso, anéis, contorno, brilho do hover, escurecimento dos vizinhos, bloom, exposição, luzes, painéis do ambiente, pele (cor, opacidade de frente e de borda) e as variáveis CSS da interface.
- **Contraste:** contorno × fundo ≥ **3:1**; texto da interface × fundo do painel ≥ **4,5:1**; rodapé (aviso médico e créditos) legível nos dois temas (≥ 4,5:1 contra a sua própria faixa de fundo).
- **Resolução de renderização:** `escala = min(1,5, sqrt(12.000.000 / (larguraCSS × alturaCSS × dpr²)))`, nunca abaixo de 1; contorno com `2 × dpr × escala` px. O F2 mostra a resolução real.
- **"Nenhum material plástico":** todo tecido orgânico tem verniz úmido (`clearcoat > 0`) **ou** borda translúcida (`rim > 0`), e relevo procedural.
- Piso 60 FPS com tudo ligado em 4K; o benchmark é **rebaselinado uma vez**, de propósito, ao fim deste plano.
- Interface em pt-BR. Commits por task com `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Foco de revisão

1. **Hover no tema claro** → contorno e destaque visíveis (teste de pixels nos dois temas).
2. **Trocar tema ou modo com o mouse sobre uma peça** → detecção e destaque continuam certos, sem erro no console.
3. **Camada carregada depois da troca de tema/modo** → nasce com o material e as sombras do tema/modo atual.
4. **Janela enorme ou monitor 4K com escala 2** → a escala de renderização respeita o teto de pixels.
5. **Rodapé e painel no tema claro** → legíveis (contraste calculado nas fichas + teste de cor computada).

---

### Task 1: Fichas de tema e de tecido (dados puros)

**Arquivos:** Criar `src/engine/themes.ts`, `src/engine/tissue-presets.ts`, `src/engine/color-math.ts`, `tests/engine/themes.test.ts`, `tests/engine/tissue-presets.test.ts` · Alterar `docs/DECISIONS.md` (spike + tabela "o que muda")

**Interfaces — Produz:**
- `contrastRatio(a: number, b: number): number` (WCAG, cores 0xRRGGBB) · `renderScale(cssW: number, cssH: number, dpr: number): number`
- `type ThemeId = 'claro' | 'escuro'` · `THEMES: Record<ThemeId, Theme>` · `DEFAULT_THEME: ThemeId = 'claro'` · `resolveTheme(search: string, stored: string | null): ThemeId`
- `interface Theme { id; label; background: { top; bottom; vignette }; floor: { color; ring; roughness }; outline; glow; glowStrength; neighborDim; bloom: { strength; radius }; exposure; envIntensity; envBackground; envPanels: { size: [n,n]; color; intensity; position: Vec3 }[]; lights: { hemi: { sky; ground; intensity }; key: { color; intensity; position }; rim: { color; intensity; position } }; skin: { color; opacityFacing; opacityEdge }; ui: { text; textDim; panel; panelBorder; accent; footerBand } }`
- `type DetailKind = 'none' | 'grain' | 'fibers' | 'cells' | 'pores'` · `interface TissuePreset { color; roughness; clearcoat; clearcoatRoughness; sheen; rim: number /* 0–1 borda translúcida */; rimColor; detail: { kind: DetailKind; scale: number /* ciclos por metro */; strength: number /* altura em m */ }; variation: number /* ±tom por peça */ }` · `TISSUE_PRESETS: Record<Tissue, TissuePreset>` · `ORGANIC: Tissue[]` (todos menos `reference`)
- `ATLAS_COLORS: Record<Layer, number>` (cores didáticas por camada para o modo Atlas)

- [ ] **Passo 1: Testes que falham** — `contrastRatio(0xffffff, 0x000000) ≈ 21`; `renderScale(1920, 1080, 1) = 1.5`, `renderScale(1920, 1080, 2) ≈ 1.2`, `renderScale(3840, 2160, 2) = 1`; para cada tema: `contrastRatio(outline, background.top) ≥ 3` e `≥ 3` contra `background.bottom`, `contrastRatio(ui.text, ui.panel) ≥ 4.5`, `contrastRatio(ui.text, ui.footerBand) ≥ 4.5`; tema claro tem fundo com luminância relativa > 0,35 e < 0,8 (claro, mas não branco); `resolveTheme('?tema=escuro', 'claro') = 'escuro'`, `resolveTheme('', 'escuro') = 'escuro'`, `resolveTheme('', 'xyz') = 'claro'`; todo `Tissue` tem preset com `0 ≤ roughness, clearcoat, rim ≤ 1`; todo tecido em `ORGANIC` tem `clearcoat > 0 || rim > 0` e `detail.kind !== 'none'`; toda `Layer` tem cor em `ATLAS_COLORS`.
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(visual): fichas de tema e presets de tecido`.

### Task 2: Camada própria para cabelo e pelos

**Arquivos:** Alterar `tools/pipeline/types.ts` (camada `hair`), `tools/pipeline/classify.ts`, `tests/pipeline/classify.test.ts`, `src/engine/tissue-colors.ts` (rótulo "Cabelo e pelos", **desligada** por padrão), `tests/engine/tissue-colors.test.ts`, `tests/e2e/engine.spec.ts` (testes que miravam o cabelo passam a ligar a camada)

- [ ] **Passo 1: Testes que falham** — `classify('regions', 'Eyelashes', ['Hairs'], [])` → `{ layer: 'hair', tissue: 'hair' }`; `DEFAULT_LAYER_STATE.hair === false`.
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar + `npm run assets -- --skip-fetch`. **Passo 4:** PASS (unit + e2e).
- [ ] **Passo 5:** Commit `feat(pipeline): camada própria para cabelo e pelos`.

### Task 3: Cenário por tema + interface com tema

**Arquivos:** Criar `src/engine/environment.ts`, `src/ui/ThemeToggle.svelte` · Alterar `src/engine/engine.ts`, `src/engine/renderer.ts`, `src/engine/postfx.ts` (contorno/brilho/bloom vindos do tema, via uniforms), `src/engine/materials.ts` (escurecimento e brilho do tema), `src/App.svelte` + componentes (variáveis CSS, faixa do rodapé), `tests/e2e/visual.spec.ts`

**Interfaces — Produz:**
- `createEnvironment(ctx: RenderContext): { apply(theme: Theme): void; keyLight: DirectionalLight; setShadowFlags(batch: BatchedMesh): void }` — ambiente PMREM de painéis (`scene.environment`), `scene.backgroundNode` em gradiente vertical + vinheta, plataforma circular (raio 1,4 m) com anéis, que recebe sombra; luz principal com sombra 4096 (`bias −0,0004`, `normalBias 0,003`); lotes opacos projetam e recebem sombra, translúcidos não.
- `Engine.setTheme(id: ThemeId): void` · `Engine.theme: ThemeId` · `Engine.onTheme(cb)`; gancho `__atlas.theme`, `__atlas.setTheme(id)`.
- `App.svelte` aplica `data-tema` e as variáveis CSS `--texto, --texto-suave, --painel, --borda, --destaque, --faixa-rodape` no `<html>`; rodapé ganha faixa de fundo.

- [ ] **Passo 1: Testes e2e que falham** (`tests/e2e/visual.spec.ts`) — tema padrão é `claro` e o canto superior da tela tem luminância > 150; `?tema=escuro` → luminância < 45; botão "Tema" alterna, persiste após recarregar e não gera erro de console; nos **dois** temas: `pickAt` do esterno e da patela corretos, hover na patela muda a luminância do recorte e desenha contorno (pixels com a cor do contorno do tema, tolerância ±60 por canal, > 50), e a varredura da coxa não deixa estrutura inalcançável; cor computada do texto do rodapé × cor da faixa ≥ 4,5:1 nos dois temas; há sombra no piso (recorte do piso ao lado dos pés é mais escuro que o piso longe do corpo); trocar o tema com o mouse sobre a patela mantém `hovered === 'patella-l'`.
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS (e2e inteiro + unit + check).
- [ ] **Passo 5:** Commit `feat(visual): cenário e interface por tema (claro padrão, escuro holográfico)`.

### Task 4: Materiais por tecido

**Arquivos:** Alterar `src/engine/materials.ts`, `src/engine/engine.ts`, `tests/e2e/visual.spec.ts`

**Interfaces — Produz:** `MaterialFactory` constrói de `TISSUE_PRESETS[tissue]` + tema + modo: cor com variação por peça (`hash(gid)` × `variation`), relevo procedural por `detail.kind` em `positionWorld` (`grain`: ruído 2 oitavas · `fibers`: ruído esticado no eixo Y · `cells`: Worley · `pores`: Worley invertido + ruído fino) aplicado com `bumpMap`, verniz, `sheen`, e borda translúcida `rimColor × rim × (1 − N·V)³` somada à emissão **de cena** (não vai para o alvo `emissive`, para não virar bloom). Pele: opacidade por Fresnel entre `skin.opacityFacing` e `skin.opacityEdge` do tema. `setTheme`/`setMode` reconfiguram os materiais existentes; materiais criados depois já nascem no tema/modo atual.

- [ ] **Passo 1: Testes e2e que falham** — nenhum erro/aviso de shader no console após carregar todas as camadas nos dois temas; duas vértebras vizinhas (mesmo tecido) têm cores médias diferentes (variação por peça) mas próximas (< 25 de diferença por canal); o intestino tem realce especular (pixel com luminância > 235 num recorte, tema escuro); a silhueta da pele é mais opaca na borda que no centro (luminância difere do fundo mais na borda do braço que no meio do peito sem órgãos atrás… medir no antebraço); `pickAt` segue correto; ligar "Músculos" depois de trocar para o tema escuro → músculos têm o material do tema (sem erro) e projetam sombra.
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar; ajustar presets olhando capturas de perto (osso, músculo, fígado/intestino, vasos, cérebro) nos dois temas. **Passo 4:** PASS.
- [ ] **Passo 5:** Capturas `docs/visual/plano3-{claro,escuro}-{corpo,torax,close}.png` **enviadas ao dono** (ele decide o visual); seguir trabalhando.
- [ ] **Passo 6:** Commit `feat(visual): materiais realistas por tecido com relevo procedural`.

### Task 5: Efeitos de qualidade máxima

**Arquivos:** Alterar `src/engine/postfx.ts`, `src/engine/renderer.ts`, `src/engine/engine.ts`, `src/ui/DebugOverlay.svelte`, `tests/e2e/visual.spec.ts`

**Interfaces — Produz:** `buildPostFx(scenePass, camera, uniforms)` = `FXAA( contorno sobre [ AgX( (cena × AO + bloom) × exposição ) × vinheta ] )`; GTAO a meia resolução (`radius 0,06`, `thickness 0,5`), contorno **só por fora** da peça (peças finas não perdem o brilho) com espessura `2 × dpr × escala`; `ctx.resize()` usa `renderScale`; `EngineStats.renderSize: [w, h]` mostrado no F2.

- [ ] **Passo 1: Testes que falham** — e2e: `stats().renderSize` em 1600×900/escala 1 é `[2400, 1350]`; com viewport 3840×2160 a área não passa de 12 MP; a axila/entre costelas é mais escura com AO que sem (`__atlas.setAO(false)` para comparar); hover num vaso fino (veia femoral) mostra pixels da cor quente do brilho **e** do contorno.
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(visual): oclusão de ambiente, AgX, vinheta e superamostragem com teto`.

### Task 6: Modos de visualização

**Arquivos:** Criar `src/ui/ModeSelect.svelte` · Alterar `src/engine/materials.ts`, `src/engine/engine.ts`, `src/App.svelte`, `tests/e2e/visual.spec.ts`

**Interfaces — Produz:** `type ViewMode = 'realista' | 'holografico' | 'atlas'`; `Engine.setMode(mode)`, `Engine.mode`; **Holográfico:** materiais opacos escuros com borda luminosa na cor de destaque do tema (Fresnel) indo também para o alvo `emissive` (bloom), sem relevo; **Atlas:** cor chapada `ATLAS_COLORS[layer]`, rugosidade 0,9, sem verniz nem relevo. Seletor "Modo" no painel.

- [ ] **Passo 1: Testes e2e que falham** — em cada modo: `pickAt` do esterno e da patela corretos, hover funciona, sem erro de console; no Atlas, artéria e veia têm matizes claramente diferentes (vermelho × azul) e dois ossos têm a mesma cor média (± 12); no Holográfico o interior de um osso grande é mais escuro que a sua borda.
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Commit `feat(visual): modos Realista, Holográfico e Atlas`.

### Task 7: Fechamento

- [ ] Dividir o pacote: `App.svelte` importa o motor com `import()` dinâmico (aviso de 500 kB some ou cai); `npm run build` PASS.
- [ ] Benchmark: apagar `perf/baseline-*.json`, `npm run bench` (rebaseline deliberado), FPS ≥ 60 nas duas resoluções; números em `docs/DECISIONS.md`.
- [ ] `npm test`, `npm run check`, `npm run test:e2e`, `npm run bench`, `npm run build` → PASS.
- [ ] Capturas finais dos dois temas e dos três modos em `docs/visual/plano3-*.png`, abertas e conferidas, enviadas ao dono.
- [ ] `docs/DECISIONS.md` e memória do projeto atualizados; listar o que segue adiado (SSR, névoa volumétrica, DOF, LOD, invólucro de pele se for o caso).
- [ ] Commit `chore(visual): fechamento do plano 3`.
