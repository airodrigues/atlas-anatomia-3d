# Atlas 3D Interativo do Corpo Humano: Brief Técnico e Plano de Orquestração

> **Para o Claude Code:** este documento é a especificação completa do projeto. Leia-o inteiro antes de escrever código. Você é o executor e este documento é o orquestrador: siga as fases na ordem, respeite os orçamentos de performance e os critérios de aceite, e registre as decisões em `docs/DECISIONS.md`.

---

## 1. Visão do produto

Um site interativo em 3D, **visualmente impressionante e ultrarrealista**, que mostra o corpo humano completo: pele, músculos, esqueleto, órgãos, cérebro, sistema nervoso, vasos sanguíneos, sistema linfático e articulações.

**Interação central:**
- Ao **passar o mouse** sobre qualquer estrutura, ela se **destaca** (brilho, contorno e leve ampliação ou avanço em direção à câmera) e abre uma **caixa de informações** com:
  - Nome (português, com o nome em inglês/latim como secundário)
  - **Para que serve** e **o que faz no corpo**
  - **Doenças mais comuns** naquele local
  - **Sintomas mais comuns** dessas doenças
- Ao **clicar**, a câmera foca na estrutura e libera as subestruturas dela (por exemplo: fígado, depois os 8 segmentos hepáticos).

**Requisito definidor do projeto:**
> Usar **todas as ~3.960 estruturas** do Z-Anatomy, e não um subconjunto. O alvo é um **PC potente**, mas o desafio é entregar **a melhor performance possível**, usando todos os recursos modernos de renderização na web. Nada de "simplificar removendo conteúdo": a meta é organizar, comprimir, carregar sob demanda e renderizar de forma inteligente.

---

## 2. Fonte dos modelos 3D

### 2.1 Repositório
- **GitHub:** https://github.com/LluisV/Z-Anatomy (branch padrão: `PC-Version`, último commit analisado em 25/12/2024)
- É o projeto Unity do app "Z-Anatomy PC", que inclui os modelos anatômicos.
- **Clonar sem LFS** (os modelos não estão em LFS, vêm direto no git; o repositório tem ~1,6 GB):
  ```bash
  GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 https://github.com/LluisV/Z-Anatomy vendor/z-anatomy
  ```
- Os arquivos `.blend` (Blender) ficam num link do Google Drive citado no README. Os modelos mais recentes ficam no site oficial z-anatomy.com, que **não carregou nos testes** (travou em 90%). **Use os FBX do GitHub**: eles bastam.

### 2.2 Inventário analisado (`Resources/Models/FBX/`)

Os arquivos são **FBX binário**, e cada estrutura é um **objeto separado e nomeado**. A hierarquia vem dos nós `Null` (agrupadores).

| Arquivo | Tamanho | Meshes totais | Rótulos (`.j`/`.i`) | **Estruturas reais** | Vértices |
|---|---|---|---|---|---|
| `SkeletalSystem100.fbx` | 41 MB | 1.952 | 966 | **986** | ~722 mil |
| `MuscularSystem100.fbx` | 37 MB | 686 | 0 | **686** | ~643 mil |
| `CardioVascular41.fbx` | 65 MB | 717 | 38 | **679** | ~810 mil |
| `NervousSystem100.fbx` | 54 MB | 712 | 120 | **592** | ~1,05 milhão |
| `Joints100.fbx` | 10 MB | 416 | 0 | **416** | ~167 mil |
| `Regions of human body100.fbx` | 4 MB | 301 | 42 | **259** | ~68 mil |
| `LymphoidOrgans100.fbx` | 2 MB | 223 | 56 | **167** | ~49 mil |
| `VisceralSystem100.fbx` | 18 MB | 301 | 178 | **123** | ~355 mil |
| `References100.fbx` | 0,3 MB | 54 | 0 | 54 (planos e linhas de referência) | ~6 mil |
| **Total** | **~232 MB** | **5.362** | **1.400** | **~3.960** | **~3,9 milhões** |

**Exemplos confirmados:** Fêmur (.l/.r), Neurocrânio, Cérebro, Hemisférios, Giros, Cerebelo, Tronco encefálico, Medula espinhal, Ventrículos laterais, Átrio e ventrículo direito/esquerdo, Aorta, Pulmões por lobo, Brônquios segmentares, Fígado e seus 8 segmentos (I–VIII), Vesícula, Estômago, Duodeno, Jejuno, Cólons, Apêndice, Pâncreas, Baço, Rins, Ureteres, Bexiga, Uretra, Testículos, Próstata, Língua, Glândulas salivares, Tireoide/paratireoides, Globo ocular, Linfonodos, Ligamentos.

### 2.3 Convenções de nome (extraídas do código-fonte Unity do projeto)

| Sufixo | Significado | Como tratar |
|---|---|---|
| `.l` / `.r` | Lado esquerdo / direito | Mostrar "(esquerdo)/(direito)" no painel; agrupar os pares para conteúdo comum |
| `.j` / `.i` | **Objetos de rótulo/legenda** (texto 3D), não são anatomia | **Excluir da renderização anatômica**; opcionalmente reaproveitar a posição como âncora de legenda |
| `.g` | Grupo | Nó de hierarquia/agrupamento |
| `.t` / `.s` | Variantes de nome usadas internamente | Remover do nome exibido (o código original faz `Replace(".t","").Replace(".s","")`) |
| `(Nome)` entre parênteses | Estrutura variante/acessória (ex.: "(Accessory pancreas)") | Manter, marcar como "variação anatômica" |

> Arquivos de referência: `Z-Anatomy PC/Assets/Scripts/Utils/StaticMethods.cs` e `Scripts/Base/Settings.cs`.

### 2.4 Dados extras no repositório (reaproveitar)
- **Descrições:** `Z-Anatomy PC/Assets/Definitions/*.txt`, com **3.709 descrições em inglês** (o que é e qual a função). Também há `Resources/Descriptions/OriginalDescriptions`, `TranslatedDescriptions` e francês.
- **Camadas/coleções:** `Resources/Layers/Collections - *.csv` (Arteries, Bones, Fasciae, Group-Muscles, Group-Nerve, Ligaments, Lymph, Muscles, Nerves, Refs, Skin, Veins, Viscera, BONUS), com cerca de 1.860 linhas que mapeiam as estruturas em subgrupos. **Use-as para montar as camadas e a navegação.**
- **Scripts Blender:** `Resources/Blender scripts/*.py` (hierarquia, rótulos), úteis para entender a estrutura.

### 2.5 Estado dos materiais e texturas
- Os FBX **não têm materiais nem texturas**.
- **Os UVs são parciais** (por exemplo, no visceral só uma parte das meshes tem `LayerElementUV`). Então **toda a texturização deve funcionar sem depender de UV** (ver seção 6).

### 2.6 Licença (obrigatório respeitar)
- **CC BY-SA 4.0** (Z-Anatomy) + **CC BY-SA 2.1 Japan** (BodyParts3D, base dos modelos).
- **Atribuição obrigatória** no site (rodapé e página "Créditos"):
  - "BodyParts3D, The Database Center for Life Science, CC BY-SA 2.1 Japan"
  - "Z-Anatomy, The open source atlas of anatomy, CC BY-SA 4.0"
- **ShareAlike:** os modelos derivados (GLB convertidos) devem ser distribuídos sob a mesma licença.
- **Atenção, partes NÃO comerciais** incluídas no pacote:
  - "Kidney" by lissiecowley (**CC BY-NC 4.0**)
  - "Anatomy of the Inner Ear" (University of Dundee, **CC BY-NC-SA 4.0**)
  - Também: "Brainder"/"White matter" (University of Washington), "Cranial Nerves and Foramina" (Dundee, CC BY 4.0)
  - **Ação:** o pipeline deve gerar um `licenses.json` por estrutura e uma flag `nonCommercial`. Permita um build "comercial" que exclua essas peças (o rim do BodyParts3D, que é BY-SA, continua disponível).

---

## 3. Alvo de hardware e orçamentos de performance

**Máquina alvo (referência):** CPU 8+ núcleos, 32 GB RAM, GPU classe RTX 3070/4070 ou superior, monitor 1440p a 4K, Chrome/Edge atualizados.
**Máquina mínima suportada:** GPU classe GTX 1660 / RTX 3050, 16 GB RAM, 1080p (com qualidade reduzida automaticamente).

| Métrica | Meta (alvo) | Limite aceitável |
|---|---|---|
| FPS com **todas as camadas ligadas**, 1440p | **≥ 120** | ≥ 60 |
| FPS no hover/animação | estável, sem *jank* > 16 ms | — |
| Latência do hover (mouse → destaque) | **< 1 frame** | < 16 ms |
| Primeiro conteúdo visível (corpo com pele) | **< 2,5 s** (cache frio, 100 Mbps) | < 4 s |
| Todas as camadas carregadas (sob demanda) | < 8 s cumulativo | < 15 s |
| Download total de geometria (comprimida) | **< 40 MB** | < 70 MB |
| Draw calls por frame (tudo ligado) | **< 100** | < 300 |
| Memória de GPU | < 1,5 GB | < 2,5 GB |
| Memória JS heap | < 600 MB | < 1 GB |

> Os orçamentos devem ser **medidos automaticamente** (seção 11) e registrados por fase.

---

## 4. Stack técnica

| Área | Escolha | Motivo |
|---|---|---|
| Linguagem | **TypeScript** (strict) | Projeto grande, precisa de tipos |
| Build | **Vite** | Rápido, com suporte a workers e WASM |
| 3D | **Three.js (última versão)** com **`WebGPURenderer`** e fallback automático para WebGL2 | WebGPU dá compute shaders, menos overhead e TSL para materiais |
| Shaders/Materiais | **TSL (Three Shading Language)** + `MeshPhysicalNodeMaterial` | Compila para WGSL e GLSL, com materiais avançados num lugar só |
| Hover/Picking | **GPU picking por ID** (principal) + **`three-mesh-bvh`** (fallback/precisão) | Hover instantâneo com 3,9 milhões de vértices |
| Batching | **`THREE.BatchedMesh`** (multi-draw) | ~3.960 objetos em poucas draw calls, mantendo visibilidade e cor por objeto |
| Pós-processamento | Pipeline de pós do próprio Three (TSL): **GTAO/SSAO, Bloom seletivo, SMAA/TAA, DOF opcional, tone mapping AgX/ACES** | Realismo e destaque |
| Compressão de geometria | **Meshopt** (`EXT_meshopt_compression`) + quantização | Decodifica muito rápido, ótimo para muitos objetos |
| Texturas | **KTX2/Basis (UASTC para normal maps, ETC1S para o resto)** | Ficam comprimidas também na GPU |
| Pipeline de assets | **Blender headless (Python)** + **`gltf-transform`** (CLI e API) | Conversão, limpeza e otimização reprodutíveis |
| UI | **Svelte** ou **React + Zustand** (decidir em DECISIONS.md; preferência: Svelte pela leveza) | Painel, camadas e busca |
| Animações de UI/câmera | **GSAP** ou interpolação própria com *damping* | Transições suaves |
| Busca | **MiniSearch** (com acentos e sinônimos PT/EN/Latim) | Busca instantânea entre ~4 mil estruturas |
| Workers | **Web Workers + Comlink** | Decodificação, BVH e busca fora da thread principal |
| Cache | **Service Worker (Workbox)** + **Cache Storage/IndexedDB** | Segunda visita quase instantânea |
| Testes | **Vitest** (unidade), **Playwright** (e2e + benchmarks de FPS) | Qualidade e performance mensuráveis |

---

## 5. Pipeline de assets (Fase 1: a base de tudo)

Criar em `tools/pipeline/`. **Precisa ser 100% reprodutível com um comando:** `npm run assets`.

### 5.1 Etapas
1. **Importar FBX → Blender** (headless: `blender -b -P tools/pipeline/import_fbx.py`)
   - Corrigir **escala** (unidade) e **orientação** (Y-up para o glTF). Validar se todos os sistemas se alinham no mesmo corpo.
2. **Limpeza**
   - Remover objetos `.j` / `.i` (rótulos). Exportar as **posições** deles num `labels.json` (âncoras de legenda opcionais).
   - Remover duplicatas e meshes vazias, aplicar transformações, recalcular normais (*smooth by angle*) onde estiverem quebradas.
   - Normalizar nomes: gerar o `id` estável (slug) + `rawName` + `side` (l/r/null) + flags (variante, grupo).
3. **Hierarquia e metadados**
   - Exportar a árvore (a partir dos `Null`/`.g` e dos CSV de `Resources/Layers`) para `structures.json`:
     ```json
     {
       "id": "liver",
       "rawName": "Liver",
       "system": "visceral",
       "layer": "organs",
       "parent": "digestive-system",
       "children": ["liver-segment-i", "..."],
       "side": null,
       "bbox": [[x,y,z],[x,y,z]],
       "center": [x,y,z],
       "triangles": 24310,
       "license": "CC-BY-SA-4.0",
       "nonCommercial": false,
       "chunk": "visceral-core",
       "batchIndex": 117
     }
     ```
4. **LOD (níveis de detalhe)** com `meshoptimizer` (simplificação com preservação de bordas):
   - LOD0 = original, LOD1 ≈ 50%, LOD2 ≈ 15–20% dos triângulos.
   - Estruturas minúsculas (bbox < limiar) podem ter só LOD0+LOD2.
5. **Agrupamento em *chunks* de carregamento** (por sistema e região, para *streaming*):
   - `skin` · `skeleton-axial` · `skeleton-appendicular` · `muscles-*` (por região: cabeça/pescoço, tronco, membros superiores, membros inferiores) · `viscera` · `heart-vessels` · `arteries-*` · `veins-*` · `brain` · `nerves-*` · `lymph` · `joints-ligaments`
   - Meta: **chunks de 1–6 MB** comprimidos.
6. **Exportar glTF/GLB** e otimizar com `gltf-transform`:
   - `dedup`, `prune`, `weld`, `reorder` (cache de vértices), **`quantize`**, **`meshopt`** (nível alto).
   - Manter o nome/`extras.id` em cada nó para ligar com `structures.json`.
7. **Gerar bounds e BVH offline** (opcional, recomendado): serializar a BVH de cada chunk para não recalcular no cliente.
8. **Relatório**: `assets-report.md` com triângulos por chunk, tamanho antes/depois, estruturas sem nome e alertas.

### 5.2 Critérios de aceite da Fase 1
- [ ] `npm run assets` gera tudo do zero a partir do clone do GitHub.
- [ ] **~3.960 estruturas** presentes em `structures.json` (contagem validada contra a tabela da seção 2.2; divergência > 1% exige explicação).
- [ ] Zero objetos `.j`/`.i` renderizáveis.
- [ ] Todos os sistemas alinhados (teste visual: esqueleto dentro dos músculos, órgãos dentro da caixa torácica).
- [ ] Download total comprimido dentro do orçamento (< 40 MB alvo).

---

## 6. Visual: materiais, texturas e iluminação (o "ultrarrealista e brilhante")

O realismo **não vem dos FBX** (que não têm material). Ele vem de **materiais PBR físicos + texturas procedurais/triplanares + iluminação de estúdio + pós-processamento**.

### 6.1 Sistema de materiais por tipo de tecido
Criar `src/render/materials/` com **presets por tecido**, todos baseados em `MeshPhysicalNodeMaterial` (TSL):

| Tecido | Cor base | Roughness | Clearcoat (brilho úmido) | Subsurface/Transmission | Detalhe |
|---|---|---|---|---|---|
| **Pele** | tons de pele | 0,45–0,55 | 0,1 | **SSS forte** (avermelhado) + modo translúcido | poros (normal fina), *sheen* sutil |
| **Músculo** | vermelho profundo | 0,35 | **0,6–0,8** | SSS médio | **fibras direcionais** (normal procedural alinhada ao eixo do músculo) |
| **Tendão/Fáscia/Ligamento** | branco-perolado | 0,3 | 0,7 | SSS leve | estrias longitudinais, leve iridescência |
| **Osso** | marfim | 0,6–0,7 | 0,05 | SSS muito leve | porosidade (ruído de Voronoi), osso compacto vs. esponjoso |
| **Cartilagem/Articulação** | azul-acinzentado translúcido | 0,25 | 0,8 | **transmission + thickness** | suave e vítrea |
| **Órgãos (fígado, baço, rim)** | cores anatômicas | 0,3 | **0,9** (cápsula úmida) | SSS médio-alto | micro-ruído orgânico |
| **Pulmão** | rosado | 0,5 | 0,5 | SSS | textura alveolar (ruído celular) |
| **Intestinos/Estômago** | rosa-salmão | 0,3 | 0,9 | SSS | pregas sutis |
| **Cérebro** | rosa-acinzentado | 0,4 | 0,7 | SSS | os sulcos já vêm da geometria (giros) |
| **Artérias** | vermelho vivo | 0,25 | 0,9 | SSS | — |
| **Veias** | azul-violeta | 0,25 | 0,9 | SSS | — |
| **Nervos** | amarelo-creme | 0,35 | 0,6 | SSS leve | fascículos (estrias) |
| **Linfonodos/vasos linfáticos** | verde-amarelado | 0,35 | 0,7 | SSS | — |

**Técnicas obrigatórias:**
- **Mapeamento triplanar** (TSL) para normal, roughness e AO detalhados, porque **os UVs são parciais**. Mistura suave pelas normais, com escala em mundo calibrada por tecido.
- **Texturas de detalhe "tileáveis"** (normal, roughness, AO) por tecido, em **KTX2**. Fontes: geradas proceduralmente no build (ruídos TSL "assados") e/ou **pacotes comprados/gratuitos de texturas orgânicas** (o dono do projeto aceita comprar; documentar a fonte e a licença de cada textura em `ASSETS_LICENSES.md`).
- **Subsurface scattering aproximado** (wrap lighting + espessura estimada / `thickness` + `attenuationColor`), que é essencial para "órgão e não plástico".
- **Clearcoat** para o aspecto úmido e brilhante.
- **Variação por instância:** leve variação de tom/roughness por estrutura (atributo por objeto no `BatchedMesh`) para não parecer uniforme.

### 6.2 Iluminação
- **HDRI de estúdio** (ambiente neutro, *soft boxes*) para IBL, com PMREM pré-filtrado.
- **Key light direcional + rim light** (contraluz azulado frio para silhueta). As sombras são opcionais e de alta qualidade só no modo foco.
- **Fundo:** gradiente escuro elegante + leve vinheta, sem distrair.

### 6.3 Pós-processamento
- **GTAO** (ambient occlusion), fundamental para ler cavidades e encaixes
- **Bloom seletivo** só no objeto em hover/selecionado (*emissive* controlado)
- **Contorno (outline)** do objeto em hover via máscara de ID
- **TAA ou SMAA**, **tone mapping AgX** (ou ACES), leve *film grain* opcional
- **DOF** apenas no modo foco (clique)

### 6.4 Modos de visualização
- **Realista** (padrão), **Raio-X/Holográfico** (fresnel + aditivo, camadas externas translúcidas), **Atlas** (cores didáticas por sistema)
- **Pele e músculos translúcidos** com controle deslizante de opacidade por camada

### 6.5 Critérios de aceite (visual)
- [ ] Comparação lado a lado aprovada pelo dono do projeto (screenshots de referência em `docs/visual/`).
- [ ] Nenhum material "plástico": todo tecido tem SSS + clearcoat coerente.
- [ ] Sem *seams* de textura visíveis (triplanar validado).

---

## 7. Arquitetura de renderização e performance (o coração do desafio)

### 7.1 Redução de draw calls
- Usar **`BatchedMesh`** por **(chunk × material de tecido)**. Cada estrutura vira uma geometria dentro do batch, com:
  - visibilidade individual (`setVisibleAt`)
  - cor e destaque individuais (`setColorAt` / atributo próprio para o *highlight*)
  - matriz individual (`setMatrixAt`), usada para "ampliar" a estrutura no hover sem duplicar geometria
- Meta: **< 100 draw calls** com tudo ligado.
- Em WebGL2, usar `WEBGL_multi_draw` (o BatchedMesh já faz isso). Se ausente, cair para *merge* por material + atributo `structureId`.

### 7.2 Culling e LOD
- **Frustum culling por estrutura** dentro do batch (o BatchedMesh suporta `perObjectFrustumCulled`).
- **Troca de LOD** por distância/tamanho em tela (projeção do raio da bbox). Executar a troca em lote, nunca no meio de um frame pesado.
- **Occlusion culling** (fase avançada): pré-passe de profundidade + Hi-Z em compute shader (WebGPU) para descartar estruturas escondidas (por exemplo, órgãos internos quando a pele está opaca).
- **Camadas desligadas = zero custo** (fora do batch ativo ou com visibilidade falsa).

### 7.3 Picking (hover) com ~3,9 milhões de vértices
- **Principal: GPU ID picking.** Renderizar `structureId` num *render target* pequeno (por exemplo, 1×1 ou 3×3 ao redor do cursor) só quando o mouse se move; ler assíncrono (*readback* com `readRenderTargetPixelsAsync`) para não travar a pipeline.
- **Fallback/precisão:** `three-mesh-bvh` por chunk, com a BVH **pré-gerada no pipeline** ou construída num **Web Worker**.
- Throttle do hover em `requestAnimationFrame`. Ignorar estruturas invisíveis ou totalmente translúcidas (configurável).

### 7.4 Carregamento progressivo (*streaming*)
- **Ordem:** `skin` + `viscera` (o que aparece primeiro), depois o resto em segundo plano conforme a prioridade, ou **imediatamente quando o usuário liga a camada**.
- Decodificação Meshopt e KTX2 em **workers**. Upload para a GPU em pequenos lotes por frame (*time-slicing* de ~4 ms) para não travar.
- **Service Worker** com cache dos chunks e versionamento por hash.
- **Barra de progresso real por camada**, nunca travada (lição aprendida: o site oficial do Z-Anatomy fica preso em 90%).

### 7.5 Thread principal livre
- UI reativa separada da render loop.
- Busca, BVH e parsing de JSON em workers.
- Evitar alocações por frame (pools de vetores e matrizes).

### 7.6 Qualidade adaptativa
- **Escala dinâmica de resolução** (pixel ratio) se o FPS cair abaixo da meta.
- Presets **Ultra / Alto / Médio** (AO, bloom, DOF, LOD bias, sombras), com detecção automática por benchmark rápido no primeiro acesso.

### 7.7 Critérios de aceite (performance)
- [ ] Todos os orçamentos da seção 3 atingidos na máquina alvo, medidos via Playwright + `performance` API, com relatório em `perf/REPORT.md`.
- [ ] Hover sem queda de FPS mesmo com todas as camadas ligadas.

---

## 8. Interação e UX

### 8.1 Hover (requisito principal)
1. A estrutura sob o cursor recebe **destaque**: *emissive* suave + **outline** + **bloom seletivo** + **ampliação de ~4–8%** a partir do centro da bbox (via matriz do BatchedMesh), com transição de 150–200 ms e *easing*.
2. As estruturas vizinhas ficam levemente esmaecidas (opcional, configurável).
3. **Caixa de informação** flutuante, próxima ao cursor e reposicionada para não sair da tela, com aparência de "vidro" (*glassmorphism*) e animação de entrada.
4. Conteúdo resumido no hover. No clique, abre o **painel lateral completo**.

### 8.2 Clique / foco
- Câmera voa até a estrutura (enquadra a bbox), com DOF.
- Revela as **subestruturas** (hierarquia de `structures.json`).
- *Breadcrumb*: Corpo › Sistema digestório › Fígado › Segmento IV
- `Esc` ou o botão "voltar" sobe um nível.

### 8.3 Controles gerais
- Órbita, zoom e pan suaves (*damping*), com limites para não atravessar o corpo de forma estranha (exceto no modo "dentro").
- **Painel de camadas:** Pele, Músculos, Esqueleto, Articulações/Ligamentos, Órgãos, Coração e vasos (artérias e veias separadas), Cérebro e nervos, Linfático, com opacidade por camada.
- **Corte transversal (clipping planes)** em X, Y e Z com *gizmo*.
- **Busca** ("fígado", "liver", "femur"), que ao selecionar foca na estrutura.
- **Isolar / ocultar** estrutura (botão direito ou menu contextual).
- **Atalhos de teclado** e **links compartilháveis** (`?focus=liver&layers=organs,skeleton`).
- **Acessibilidade:** navegação por teclado na árvore de estruturas, contraste AA no painel, `prefers-reduced-motion`.

---

## 9. Conteúdo (função, o que faz, doenças, sintomas)

### 9.1 Estratégia em níveis
| Nível | Quais estruturas | Conteúdo |
|---|---|---|
| **N1: principais** (~150–300) | Órgãos, ossos principais, grandes músculos, regiões do cérebro, grandes vasos e nervos | **Completo:** função, o que faz, **doenças comuns (3–6)**, **sintomas de cada uma**, curiosidade |
| **N2: intermediárias** (~800) | Músculos e ossos menores, ramos nomeados | Função + o que faz + "problemas relacionados" (quando houver) |
| **N3: todas as demais** (~3.000) | Subestruturas finas | Descrição (a partir dos 3.709 textos do repositório, traduzidos) + referência ao "pai" para doenças |

> Estruturas minúsculas (um ramo arterial, um giro) geralmente **não têm doenças próprias**. O painel deve herdar e exibir as do pai ("Doenças do fígado que podem afetar esta região").

### 9.2 Esquema (`content/pt-BR/<id>.json`)
```json
{
  "id": "liver",
  "nome": "Fígado",
  "nomeEN": "Liver",
  "nomeLatim": "Hepar",
  "sistema": "Digestório",
  "resumo": "Maior glândula do corpo...",
  "funcao": ["Produz bile", "Armazena glicogênio", "Desintoxica substâncias"],
  "oQueFaz": "Texto explicativo curto e claro...",
  "doencas": [
    { "nome": "Esteatose hepática (gordura no fígado)",
      "sintomas": ["Geralmente sem sintomas no início", "Cansaço", "Desconforto no lado direito do abdome"] }
  ],
  "curiosidade": "...",
  "fontes": ["..."],
  "revisado": false
}
```

### 9.3 Processo
1. Traduzir para PT-BR as 3.709 descrições existentes, com glossário anatômico consistente (Terminologia Anatômica).
2. Gerar o conteúdo N1/N2 em lotes, por sistema.
3. **Revisão:** como é conteúdo de saúde, marcar `revisado: false` até haver revisão humana, de preferência de um profissional da área. Exibir no site o aviso: *"Conteúdo educativo. Não substitui avaliação médica."*
4. Validação automática: todo `id` em `structures.json` tem conteúdo (N1, N2 ou N3), e nenhum JSON fica fora do esquema (validar com Zod/JSON Schema).

---

## 10. Estrutura de pastas sugerida

```
atlas-anatomia-3d/
├─ vendor/z-anatomy/            # clone do GitHub (no .gitignore)
├─ tools/pipeline/              # Blender py + gltf-transform scripts
│  ├─ import_fbx.py
│  ├─ clean_and_export.py
│  ├─ build_hierarchy.ts
│  ├─ optimize.ts
│  └─ report.ts
├─ public/
│  ├─ models/<chunk>.glb        # gerados (meshopt + quantize)
│  ├─ textures/*.ktx2
│  ├─ env/studio.hdr (ou .ktx2)
│  └─ data/structures.json, labels.json, licenses.json, search-index.json
├─ content/pt-BR/*.json         # conteúdo médico
├─ src/
│  ├─ render/  (renderer, batches, lod, culling, picking, postfx)
│  ├─ render/materials/ (presets TSL por tecido, triplanar, sss)
│  ├─ loading/ (streaming, workers, cache)
│  ├─ interaction/ (hover, focus, camera, clipping)
│  ├─ ui/ (painel, camadas, busca, breadcrumb, créditos)
│  ├─ data/ (store, schemas)
│  └─ main.ts
├─ perf/ (benchmarks Playwright + REPORT.md)
├─ docs/ (DECISIONS.md, visual/, ASSETS_LICENSES.md)
└─ CREDITS.md                   # atribuições CC BY-SA obrigatórias
```

---

## 11. Medição e qualidade

- **Overlay de debug** (tecla `F2`): FPS, ms por frame (CPU/GPU), draw calls, triângulos visíveis, memória, chunks carregados, LOD ativo. Usar `stats-gl` e o `renderer.info`.
- **Benchmark automatizado (Playwright):** cenário fixo de câmera (giro de 360°, zoom no coração, hover em 50 estruturas aleatórias, todas as camadas ligadas). Exporta métricas em JSON e compara com a execução anterior, **falhando se regredir > 10%**.
- **Testes de unidade:** parsing de nomes (sufixos), hierarquia, esquema de conteúdo, busca com acentos.
- **Testes visuais:** screenshots de referência por modo de visualização.

---

## 12. Plano de execução por fases (orquestração)

> **Regra do orquestrador:** cada fase termina com **demo funcionando + critérios de aceite checados + atualização do `docs/DECISIONS.md`**. Não avance com orçamento de performance estourado sem registrar o motivo e o plano.

| Fase | Entrega | Paralelizável com subagentes? |
|---|---|---|
| **0. Setup** | Vite + TS + Three (WebGPU) + lint + testes + clone do repositório Z-Anatomy | — |
| **1. Pipeline de assets** | Seção 5 completa, com `assets-report.md` | Sim: (a) conversão/limpeza Blender, (b) hierarquia/CSV/metadados, (c) otimização/LOD |
| **2. Motor de renderização** | BatchedMesh por chunk, streaming, LOD, culling, overlay de performance, **todas as ~3.960 estruturas na tela** | Parcial |
| **3. Picking e hover** | GPU picking + BVH fallback + destaque (emissive/outline/bloom/ampliação) | — |
| **4. Visual premium** | Materiais por tecido (TSL), triplanar, SSS, clearcoat, HDRI, pós-processamento, modos de visualização | Sim: (a) materiais, (b) luz/pós, (c) pipeline de texturas KTX2 |
| **5. UI/UX** | Painel de info, camadas, busca, foco/breadcrumb, cortes, links compartilháveis | Sim: UI × interação 3D |
| **6. Conteúdo** | Tradução das 3.709 descrições + N1/N2 com doenças e sintomas + validação | **Sim**, por sistema (um subagente por sistema) |
| **7. Otimização final** | Occlusion culling (Hi-Z), qualidade adaptativa, cache SW, benchmarks no alvo | — |
| **8. Polimento e publicação** | Créditos/licenças, aviso médico, SEO básico, build comercial vs. não comercial | — |

**Marco de validação com o dono do projeto:** ao final da **Fase 4**, com o **sistema visceral completo e bonito**, enviar screenshots/vídeo para aprovação do visual antes de escalar para o restante do polimento.

---

## 13. Riscos conhecidos e mitigações

| Risco | Mitigação |
|---|---|
| Escala/orientação diferentes entre FBX | Validar alinhamento na Fase 1 com teste visual e bboxes |
| Objetos `.j`/`.i` confundidos com anatomia | Filtro explícito + teste de contagem |
| Malhas com normais quebradas ou faces duplicadas | `weld` + recálculo de normais no pipeline |
| Peso de download | Meshopt + quantize + LOD + streaming por camada |
| Draw calls e *stutter* no upload | BatchedMesh + *time-slicing* do upload em workers |
| Hover lento | GPU ID picking assíncrono + BVH pré-computada |
| "Cara de plástico" | Presets por tecido com SSS + clearcoat + triplanar + AO + HDRI |
| Erros de conteúdo médico | Níveis de conteúdo, `revisado:false`, aviso no site, revisão humana |
| Licenças NC misturadas | `licenses.json` por estrutura + build comercial que exclui NC |
| WebGPU indisponível | Fallback automático para WebGL2 (testar os dois caminhos no CI) |

---

## 14. Definição de pronto (projeto)

- [ ] As **~3.960 estruturas** navegáveis, com hover e painel.
- [ ] **≥ 60 FPS** (meta 120) na máquina alvo com tudo ligado.
- [ ] Visual aprovado pelo dono do projeto ("ultrarrealista e brilhante").
- [ ] Conteúdo N1 completo (função, o que faz, doenças, sintomas) em PT-BR.
- [ ] Créditos CC BY-SA e aviso médico visíveis.
- [ ] `npm run assets && npm run build` reproduz tudo do zero.

---

*Fonte dos modelos: https://github.com/LluisV/Z-Anatomy. Modelos: BodyParts3D (DBCLS, CC BY-SA 2.1 JP) e Z-Anatomy (CC BY-SA 4.0).*
