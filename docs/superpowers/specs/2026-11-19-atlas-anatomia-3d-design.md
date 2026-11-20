# Atlas Anatomia 3D — Documento de Design

> Data: 19/11/2026 · Base: `ATLAS_ANATOMIA_3D.md` (a spec técnica completa) + as decisões desta conversa.
> Este documento **não repete** a spec: registra o que foi decidido, o que muda em relação a ela e o que é a primeira entrega. Onde não diz nada, vale a spec.

---

## 1. Intenção (o porquê)

Um **site educativo** em 3D, **muito bonito**, para alguém entrar e **ver tudo o que compõe o corpo humano**: passar o mouse numa parte, ver ela **crescer e acender**, e entender **para que ela serve** e **qual o principal risco** (a doença mais comum ali e seus sintomas). O efeito "uau" é o produto: o visual é o critério número um, e a completude anatômica (todas as ~3.960 estruturas do Z-Anatomy) é o segundo, sem abrir mão de fluidez.

**Público:** pensado para leigos (linguagem simples, nomes populares primeiro). **Por enquanto, uso pessoal do dono, só no PC dele, com qualidade máxima e todos os recursos de renderização disponíveis** — nada de economizar visual pensando em máquinas fracas.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Todas as ~3.960 estruturas reais do Z-Anatomy na tela, organizadas em camadas.
- Hover com aumento + brilho + contorno + caixa de informação, instantâneo.
- **Navegação em níveis para leigos:** na vista do corpo inteiro, o hover pega partes **reconhecíveis** (Fígado, Fêmur, Coração, Bíceps); o clique entra na parte e libera as subpartes, até o nível mais fino. As ~3.960 continuam todas acessíveis.
- Toda estrutura mostra **função** e **principal risco** com sintomas: os próprios (partes principais) ou herdados do "pai de conteúdo" (§7.1).
- Visual de **laboratório futurista** com **tecidos realistas, brilhantes e úmidos**.
- **Qualidade máxima** no PC do dono (RTX 5080 Laptop, 16 GB VRAM), mantendo ≥ 60 FPS estáveis (meta 120).

**Não-objetivos (agora)**
- Versão para celular ou para PCs fracos (sem presets reduzidos nem qualidade adaptativa por enquanto).
- Monetização / build comercial (a flag `nonCommercial` é gerada, mas o build separado fica para depois).
- Publicação em servidor.

**Anti-objetivos (seria fracasso mesmo funcionando)**
- "Cara de plástico" ou de modelo de jogo barato.
- Cortar estruturas para ganhar desempenho.
- Barra de progresso travada (o problema do z-anatomy.com).
- Hover com atraso perceptível ou queda de FPS.
- Cenário futurista que ofusca a anatomia: o ambiente emoldura, o corpo é a estrela.

## 3. Restrições

- **Licença:** CC BY-SA 4.0 (Z-Anatomy) + CC BY-SA 2.1 JP (BodyParts3D), com atribuição visível; peças NC sinalizadas (spec §2.6).
- **Conteúdo de saúde:** `revisado: false` + aviso "Conteúdo educativo. Não substitui avaliação médica."
- **Sem subagentes:** todo o trabalho (código, pipeline, conteúdo, revisões) é feito na sessão principal.
- **Ambiente:** Windows 11, Node 26, Git 2.54, **Blender 4.5.10 LTS** instalado em `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`.
- **Texturas e HDRI:** só fontes com licença clara (preferência CC0), cada uma registrada em `docs/ASSETS_LICENSES.md`.

## 4. Abordagens consideradas

| | Abordagem | Prós | Contras | Decisão |
|---|---|---|---|---|
| **A** | **Three.js (WebGPU + fallback WebGL2) + TSL + Svelte 5; conteúdo escrito em níveis** | É a base da spec; TSL permite materiais orgânicos sob medida; ecossistema grande (three-mesh-bvh, gltf-transform, meshopt) | WebGPU + BatchedMesh com recursos por objeto precisa ser validado na versão instalada | **Escolhida** |
| B | Babylon.js | Highlight/Glow e picking prontos; WebGPU maduro | Spec inteira pensada em Three; menos referências de material orgânico | Descartada |
| C | Conteúdo só com os textos Wikipédia do repositório | Rápido | PT de Portugal traduzido por máquina, longo, sem doenças na maioria das peças | Descartada como conteúdo final; **usada como fonte** |

Outras avaliadas e descartadas:
- **Unity (exportação WebGPU/WebGL)** — o próprio Z-Anatomy é um projeto Unity, mas no navegador o build fica pesado (dezenas de MB de runtime, carregamento lento), sem HDRP na web, e a UI/SEO/acessibilidade ficam ruins. Bom para app desktop, ruim para site.
- **Unreal + Pixel Streaming** — o visual mais forte possível, mas renderiza num servidor com GPU por usuário: custo contínuo, latência no hover e dependência de nuvem. Desproporcional.
- **PlayCanvas** — bom motor web, mas ecossistema menor e editor em nuvem; nenhuma vantagem real sobre Three aqui.

**Por que A (avaliação minha, não herdada):** para um *site*, Three.js é o melhor equilíbrio entre teto visual e controle. O realismo pedido não vem de recurso pronto de motor nenhum (os FBX não têm material); vem de materiais por tecido escritos à mão, e o TSL do Three compila o mesmo material para WebGPU e WebGL2. O ecossistema resolve as partes difíceis (three-mesh-bvh, gltf-transform, meshopt, KTX2). **Crítica ao plano da spec:** (1) WebGPU como caminho principal é a aposta mais arriscada — `WebGPURenderer` + `BatchedMesh` + pós-processamento ainda amadurecem, por isso o spike de validação vem primeiro e WebGL2 é reserva real, não teórica; (2) 120 FPS a 1440p com pele translúcida + GTAO + bloom num notebook é ambicioso — 60 FPS estável é o piso inegociável, 120 é meta; (3) os maiores riscos do projeto não estão no motor, e sim no conteúdo (herança de doenças, §7.1) e na pele (feita de ~260 retalhos de região, §5.3).

## 5. Decisões

### 5.1 Do dono do projeto
- Usar **todas** as ~3.960 estruturas (nada de subconjunto).
- Hover: a parte **aumenta**, **realça** e abre caixa com **função** e **principal risco + sintomas** (site educativo, público leigo).
- Por enquanto: **só no PC dele, qualidade máxima, todos os recursos possíveis**.
- Visual **futurista**, **bonito e moderno**, com **texturas realistas e cores brilhantes**.
- Instalar o Blender e usar o pipeline da spec.
- A escolha da stack fica comigo, desde que criticada e justificada (§4).

### 5.2 Mudanças em relação à spec
1. **Ambiente futurista** substitui o "fundo neutro sem distrair" da spec §6.2 (pedido do dono; detalhado em §6).
2. **A aprovação visual será com o corpo inteiro**, não só o visceral (decisão minha: a conversa original falava em visceral primeiro, mas o pedido atual é "use todas as estruturas"; o pipeline converte tudo de qualquer forma).

### 5.3 Decisões minhas (corrigíveis)
- **Stack: Caminho A (Three.js)**, pelos motivos da §4.
- **UI em Svelte 5** (spec deixava em aberto): mais leve, não disputa a thread com a renderização.
- **Raiz do projeto = esta pasta** (`D:\IA\projetos\Medicine`), não uma subpasta `atlas-anatomia-3d/`.
- **Download só do necessário** do GitHub (pastas `Resources/Models/FBX`, `Z-Anatomy PC/Assets/Definitions`, `Resources/Layers`, `Resources/Blender scripts`, e os scripts `StaticMethods.cs`/`Settings.cs`), via lista da API do GitHub + download direto, em vez de clonar 1,6 GB. Script reprodutível em `tools/pipeline/fetch.ts`.
- **Vista inicial:** pele em "vidro" translúcido (~12–18% de opacidade, com fresnel). **Camadas ligadas no início:** pele (vidro), esqueleto, órgãos, coração e vasos, encéfalo e nervos. **Músculos começam desligados** (opacos, esconderiam tudo por dentro); articulações e linfático também desligados. Um clique deixa a pele opaca/realista.
- **Pele = ~260 retalhos de região** (verificado: `Collections - Skin.csv` lista regiões como "Frontal region", "Palm", "Sole", e não uma superfície única; vêm do `Regions of human body100.fbx`). No pipeline, os retalhos são soldados (`weld`) num único "invólucro" para o modo vidro/realista, sem costuras visíveis; os retalhos individuais continuam existindo como estruturas de "regiões do corpo" para hover quando essa camada estiver ativa.
- **Pele em vidro não captura o hover:** enquanto translúcida, o mouse "atravessa" a pele e pega o que está dentro; com a pele opaca, ela volta a ser selecionável.
- **Aumento no hover proporcional ao tamanho:** ~5% em estruturas grandes, até ~14% em pequenas (senão o aumento de um ramo arterial é invisível), mais um leve avanço em direção à câmera; 180 ms com easing.
- **Fonte do conteúdo:** escrevo o N1 em PT-BR a partir do meu conhecimento, usando as seções "Clinical significance / Diseases / Symptoms" dos textos do repositório como apoio. Nomes PT seguem a Terminologia Anatômica.
- **Ordem do conteúdo N1:** primeiro lote (~80) com órgãos viscerais, coração e grandes vasos, encéfalo e partes principais, ossos principais e grandes músculos; depois completar até ~250–300. Até lá, as demais herdam conforme §7.1.
- **Texto N3 na Página 1 (descrição de cada estrutura):** script extrai o 1º parágrafo da seção em português de cada definição do repositório e normaliza pt-PT → pt-BR por glossário; aparece marcado como "descrição automática". Reescrita manual progressiva por sistema depois (é a maior tarefa de texto do projeto: ~3.700 itens). Estrutura sem arquivo de definição (~200, já que há 3.761 arquivos para ~3.960 estruturas, e nomes podem não casar) mostra a descrição do "pai de conteúdo".

## 6. Direção visual

**Conceito: "Laboratório holográfico de anatomia".** O corpo real, úmido e brilhante, flutua sobre uma plataforma de luz num ambiente escuro de alta tecnologia.

```
 ┌────────────────────────────────────────────────────────────────────┐
 │ ATLAS·3D  ▸ Corpo › Digestório › Fígado          [busca ⌕]   ◐ ⚙  │  ← barra fina, vidro
 │┌──────────┐                                                        │
 ││ CAMADAS  │            · ·   partículas lentas   ·                 │
 ││ ◉ Pele ▬ │                   ╭─────╮                 ┌───────────┐│
 ││ ◉ Músc ▬ │                   │corpo│  ← rim ciano    │ FÍGADO    ││
 ││ ◉ Ossos  │                   │ 3D  │                 │ Hepar     ││  ← caixa de vidro,
 ││ ◉ Órgãos │                   │     │                 │ função…   ││    borda luminosa
 ││ ◉ Vasos  │                   ╰──┬──╯                 │ doenças…  ││
 ││ ◉ Nervos │              ═══════╧═══════ ← anéis      └───────────┘│
 │└──────────┘        ░░ grade em perspectiva sumindo na névoa ░░      │
 │ CC BY-SA · BodyParts3D · Z-Anatomy        Conteúdo educativo…      │
 └────────────────────────────────────────────────────────────────────┘
```

- **Paleta do ambiente:** fundo azul-petróleo quase preto (#05090f → #0a1622), acentos **ciano** (#3de8ff) e um toque **âmbar** (#ffb547) para dados/alertas. Os tecidos mantêm cores anatômicas reais (spec §6.1), mais saturadas e com clearcoat forte, para "brilhar" contra o fundo frio.
- **Cenário:** plataforma circular sob os pés com anéis concêntricos animados e reflexo suave; grade em perspectiva que some em névoa volumétrica; partículas finas em suspensão; leves linhas de varredura (scan) que passam pelo corpo ao carregar uma camada.
- **Luz:** HDRI de estúdio (Poly Haven, CC0) para os reflexos úmidos + key light quente + **rim light ciano** forte para recortar a silhueta + luz de preenchimento vinda da plataforma.
- **Pós:** GTAO, bloom (forte no hover, sutil nos anéis/HUD), tone mapping AgX, SMAA/TAA, vinheta e grão leve; DOF só no modo foco.
- **Hover:** aumento + emissive quente + contorno ciano + bloom; vizinhos levemente esmaecidos.
- **Caixa de hover (curta):** vidro fosco escuro, borda com gradiente ciano luminoso, cantos com "colchetes" de HUD, entrada com fade + leve deslize. Conteúdo: **nome popular** grande (latim/EN pequeno em monoespaçada) · **Função** em 1 frase · **Principal risco**: a doença mais comum + 2–3 sintomas em chips âmbar. Reposiciona para não sair da tela.
- **Painel do clique (completo):** "o que faz" em linguagem simples, outras doenças comuns (3–6) com sintomas, curiosidade, subpartes navegáveis e aviso médico.

```
 ┌─ FÍGADO ─────────────── hepar ┐
 │ Função                         │
 │ Filtra o sangue, produz bile e │
 │ guarda energia (glicogênio).   │
 │ ⚠ Principal risco              │
 │ Gordura no fígado (esteatose)  │
 │ [cansaço] [dor lado direito]   │
 │ [geralmente sem sintomas]      │
 └──────────── clique: mais ▸ ────┘
```
- **Tipografia:** "Space Grotesk" (títulos/HUD) + "Inter" (texto) + "JetBrains Mono" (rótulos técnicos), via Google Fonts (ou self-hosted).
- **Modos:** Realista (padrão), Holográfico (fresnel aditivo ciano em tudo), Atlas (cores didáticas por sistema).
- **Texturas:** detalhe por tecido (fibras musculares, poros ósseos, superfície vascular, alvéolos, pregas) gerado proceduralmente em TSL e "assado" em KTX2 no build; quando houver CC0 orgânica boa (ambientCG/Poly Haven), usar como base de detalhe. Tudo triplanar (UVs parciais).

### 6.1 Qualidade máxima (todos os recursos)
Preset único **Ultra**, sem degradação automática:
- Resolução nativa (`devicePixelRatio` real) + TAA; LOD0 sempre que a estrutura ocupa área visível (LOD só para o que está longe/minúsculo).
- **Sombras suaves sempre ligadas** (shadow map de alta resolução na key light, contato com a plataforma).
- **GTAO** em qualidade alta, **SSR** (reflexos em tela) no chão/plataforma e nas superfícies úmidas, **bloom** seletivo, **DOF** no modo foco, **névoa volumétrica** leve no ambiente.
- SSS aproximado + clearcoat + sheen em todos os tecidos; texturas de detalhe em alta resolução (KTX2 UASTC).
- Overlay F2 sempre disponível para conferir FPS, draw calls e memória; se algum efeito derrubar abaixo de 60 FPS, ele é otimizado, não removido.

## 7. Conteúdo: como toda estrutura chega a doenças e sintomas

**Formato por estrutura principal:** nome popular, função (1 frase), "o que faz" (curto, leigo), **principal risco** (1 doença + 2–3 sintomas), outras doenças comuns (3–6, com sintomas), curiosidade. Linguagem para quem não é da área.

### 7.1 Herança por "pai de conteúdo" (separada da hierarquia 3D)
A hierarquia dos FBX é **por sistema**: um ramo da artéria hepática está na árvore arterial, não no fígado. Herdar pela árvore 3D faria a maioria dos hovers cair num "pai" sem doenças. Por isso:
- `content-parents.json` mapeia cada `id` para seu **pai de conteúdo** (ex.: `ramo-da-arteria-hepatica` → `arteria-hepatica` → `figado`; `giro-angular` → `lobo-parietal` → `cerebro`), montado por regras (nomes, região, bbox contida no órgão, CSV de camadas) + ajustes manuais.
- **Entradas de reserva** por **região** (cabeça, pescoço, tórax, abdome, pelve, membros) e por **sistema** (doenças gerais de ossos, músculos, artérias, veias, nervos, linfonodos, ligamentos, pele) garantem que toda cadeia termine em conteúdo real.
- No painel: "Doenças do fígado que podem afetar esta região" quando herdado.
- **Teste automático:** 100% dos `id` resolvem para ao menos uma doença com sintomas; o relatório lista quantas usam conteúdo próprio, de órgão, de região ou de sistema.

### 7.2 Créditos de texto
As definições do repositório são texto derivado da **Wikipédia (CC BY-SA)**; o que for extraído delas recebe crédito à Wikipédia na página de créditos, além de BodyParts3D e Z-Anatomy.

## 8. Primeira entrega ("Página 1")

Corresponde às fases 0–4 da spec + parte da 5 e o primeiro lote da 6:

1. **Setup** (Vite + TS strict + Three + Svelte 5 + Vitest + Playwright).
2. **Pipeline completo** (`npm run assets`): download → Blender headless → limpeza (.j/.i fora) → hierarquia/CSV → LOD → chunks → GLB meshopt+quantize → `structures.json`, `labels.json`, `licenses.json`, `assets-report.md`.
3. **Motor:** BatchedMesh por chunk × tecido, streaming por camada com progresso real, LOD, frustum culling, overlay F2. **Todas as estruturas na tela.**
4. **Hover:** GPU ID picking + aumento/realce/contorno/bloom + caixa de vidro.
5. **Visual premium:** materiais por tecido, triplanar, SSS aproximado, clearcoat, HDRI, pós, ambiente futurista, 3 modos.
6. **UI mínima:** camadas com opacidade, breadcrumb + clique para focar e revelar subestruturas, Esc volta, créditos e aviso médico.
7. **Conteúdo:** descrição automática para todas + N1 do primeiro lote (~80) + entradas de reserva por região/sistema + `content-parents.json`, com o teste de 100% de cobertura (§7.1).
8. **Ponto de aprovação visual** com screenshots/vídeo em `docs/visual/`.

**Fica para depois:** busca (MiniSearch), cortes transversais, links compartilháveis, menu isolar/ocultar, occlusion culling Hi-Z, Service Worker, restante do N1 e N2, build comercial. **Só se um dia virar site público:** presets reduzidos, qualidade adaptativa, versão celular.

## 9. Riscos específicos desta entrega

| Risco | Plano |
|---|---|
| WebGPURenderer + BatchedMesh com cor/visibilidade/matriz por objeto e readback assíncrono podem ter lacunas na versão atual do Three | Spike de validação no início da fase de motor; se falhar, WebGL2 como caminho principal (mesma arquitetura) e WebGPU depois |
| FBX com escala/orientação diferentes entre sistemas | Validar bboxes e teste visual na fase de pipeline |
| Pele em vidro + milhares de peças translúcidas = custo de transparência e ordenação | Pele como única camada translúcida por padrão; demais opacas; ordenação por batch |
| Conteúdo médico com erro | `revisado:false`, aviso, fontes no JSON |

## 10. Deixado para quem constrói

Limiar exato de "estrutura minúscula" para LOD; agrupamento final dos chunks; escalas triplanares por tecido; valores finais de materiais e pós (ajuste visual iterativo); estrutura interna dos módulos dentro do layout de pastas da spec §10.
