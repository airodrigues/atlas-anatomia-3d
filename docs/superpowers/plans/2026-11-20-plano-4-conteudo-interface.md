# Atlas Anatomia 3D — Plano 4: Conteúdo, navegação em níveis e interface

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans (execução **nativa**). **Proibido usar subagentes.** Passos em checkbox (`- [ ]`).

**Objetivo:** ao passar o mouse, o atlas destaca uma **parte reconhecível** (Fígado, Coração, Fêmur) e mostra, em português simples, **para que serve** e **um problema comum com seus sintomas**; o clique entra na parte, abre o painel completo e libera as subpartes.

**Arquitetura:** o conteúdo é escrito à mão em JSON (`content/pt-BR/`), validado e resolvido por funções puras (`tools/content/`) que geram `public/data/content.json`: para cada estrutura, a ficha própria (se houver), a ficha herdada e a parte reconhecível a que ela pertence. O motor carrega esse índice; um módulo puro de navegação decide o alvo do hover (parte reconhecível fora do foco, peça individual dentro dele) e mantém a pilha de foco. O destaque passa a crescer **cada peça em torno do próprio centro**. A interface (Svelte) ganha cartão de hover, painel de detalhes, trilha de navegação e créditos.

**Stack:** igual aos planos anteriores (Three 0.187 WebGPU, Svelte 5, Vitest, Playwright/Edge).

**Spec (design):** `docs/superpowers/specs/2026-11-19-atlas-anatomia-3d-design.md` (§2, §6 caixa de hover, §7, §8).

## Medições que decidiram o plano (20/11/2026)

- **Nomes em português do repositório não são confiáveis:** em 56 títulos amostrados, ~24 (≈ 43%) estavam errados — título do órgão maior ("Tríceps" para a cabeça lateral, "Falange" para uma falange específica), tradução automática ruim ("Juntas", "Nós axilares", "Eixo (C2)") ou lixo ("OLIVA/"). E **604 de 2.249 nomes** não têm arquivo.
- **Primeiros parágrafos:** 1.475 utilizáveis de 1.644, mas vários descrevem a estrutura maior.
- As partes reconhecíveis existem nos dados com chaves estáveis (`heart`, `liver`, `brain`, `femur`, `knee-joint`…); `ileum` não existe.

## O que muda em relação ao design aprovado

| Item do design | Situação neste plano |
|---|---|
| Nomes em pt-BR para tudo | **Só o que eu escrever à mão é mostrado como português.** As demais peças aparecem com o **nome técnico em inglês, marcado como tal** — melhor que um português errado mostrado com confiança. A tradução dos ~2.250 nomes vira trabalho próprio, por sistema. |
| "Descrição automática" em todas as estruturas | Só no **painel de detalhes**, marcada como automática (Wikipédia, tradução automática, pode descrever a estrutura maior). **Nunca no cartão de hover.** |
| "Principal risco" | O texto diz **"Um problema comum"**: não tenho como afirmar aqui qual é o mais frequente. Tudo sai `revisado: false`. |
| DOF no modo foco | **Substituído** por escurecer o que está fora do foco. |
| Opacidade por camada | **Só a pele** ganha controle agora; as outras camadas seguem liga/desliga. |
| Emendas da pele; peças longas que se deslocam ao acender | **Depois.** |

## Restrições globais

- **Chaves de conteúdo pelo nome-base** (`slugify(base, null)`): esquerdo e direito compartilham a ficha. Toda chave é validada contra os dados (chave que não existe em `structures.json` reprova).
- **Ficha:** `{ key, nome, nomeTecnico?, funcao (1 frase, ≤ 160 caracteres), oQueFaz (≤ 420), problemas: [{ nome, sintomas: [2–4] }] (1–6; o primeiro vai para o hover), curiosidade?, revisado: false }`. Linguagem para leigos; sem "o mais comum", sem números de prevalência, sem orientação de tratamento.
- **Reservas por camada** (`@skeleton`, `@muscles`, `@arteries`, `@veins`, `@nerves`, `@joints`, `@lymph`, `@skin`, `@hair`, `@organs`, `@heart`, `@brain`, `@fasciae`, `@membranes`, `@attachments`) garantem que toda cadeia termine em conteúdo. **Isenção nomeada:** a camada `references` (planos e linhas, não são partes do corpo).
- **Herança, em ordem:** ficha própria → regra de órgão pelo nome (vasos, nervos, linfonodos de um órgão: `hepatic|liver` → fígado, `renal|kidney` → rim, `gastric|stomach`, `splenic`, `pulmonary|lung|bronch`, `coronary|cardiac`, `cerebr|cerebell`, `pancrea`, `thyroid`) → ancestral mais próximo com ficha → reserva da camada.
- **Parte reconhecível** de uma peça = ela mesma ou o ancestral mais próximo **com ficha própria**. Áreas de fixação nunca são rotuladas como origem/inserção.
- **Hover:** fora do foco destaca a parte reconhecível inteira (ou a peça, se não houver); dentro do foco, a peça. O gancho `picked` devolve sempre a peça crua; `hovered` passa a ser o alvo.
- **Destaque de conjunto:** cada peça cresce em torno do **próprio** centro (nada de centro comum: num grupo grande as pontas andariam ~1,5 cm e voltariam a tapar vizinhos). A varredura de alcance roda com um conjunto aceso.
- **Clique ≠ arrastar:** clique = soltar a menos de 5 px e 400 ms de onde apertou; o alvo é capturado antes de o arrasto cancelar o hover.
- Créditos passam a citar a **Wikipédia (CC BY-SA)** na interface. Aviso médico sempre visível.
- Commits por task com `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Foco de revisão

1. **Peça sem ficha nem ancestral com ficha** (nervo fino da mão) → cartão mostra o nome técnico marcado e o problema comum da reserva da camada, dizendo de onde veio.
2. **Clique durante/apos arrastar a câmera** → não entra em foco.
3. **Esc na raiz / clique no vazio** → não quebra; volta à vista inicial.
4. **Entrar numa parte cujas peças estão em camada desligada ou ainda carregando** → foco funciona com o que há; ao carregar, as peças entram no destaque.
5. **Subpartes escondidas por dentro (fígado × segmentos)** → ao entrar, as subpartes ficam visíveis e detectáveis; ao sair, tudo volta.

---

### Task 1: Conteúdo — esquema, herança e índice (com 10 fichas + reservas)

**Arquivos:** Criar `tools/content/schema.ts`, `tools/content/resolve.ts`, `tools/content/build.ts`, `content/pt-BR/_reservas.json`, `content/pt-BR/orgaos.json` (10 primeiras fichas), `tests/content/schema.test.ts`, `tests/content/resolve.test.ts`, `tests/content/coverage.test.ts` · Alterar `package.json` (`"content": "tsx tools/content/build.ts"`), `tools/pipeline/run.ts` (chama o build de conteúdo no fim), `vitest.config.ts`

**Interfaces — Produz:**
- `interface Entry { key: string; nome: string; nomeTecnico?: string; funcao: string; oQueFaz: string; problemas: { nome: string; sintomas: string[] }[]; curiosidade?: string; revisado: boolean }` · `validateEntry(e: unknown): string[]` (erros) · `baseKey(s: Pick<Structure,'base'>): string`
- `resolveContent(structures: Structure[], entries: Map<string, Entry>): Map<string, Resolved>` com `Resolved = { own: string | null; inherit: string; via: 'propria' | 'orgao' | 'ancestral' | 'camada' | 'isenta'; landmark: string | null }`
- `content.json`: `{ entries: Record<string, Entry>; ids: Record<string, [own: string | null, inherit: string, via: string, landmark: string | null]>; descriptions: Record<string /* baseKey */, string>; stats: { propria; orgao; ancestral; camada; isenta } }`

- [ ] **Passo 1: Testes que falham** — esquema: ficha sem problemas, com sintoma vazio, `funcao` > 160, `revisado: true` → erros; resolver com estruturas sintéticas: `Common hepatic artery` (artéria, sob `Aorta.g`) → `liver` via `orgao`; `Angular gyrus` sob `Parietal lobe.g` → `Brain.g` → `brain` via `ancestral`, landmark = id do grupo `brain`; segmento do fígado → `liver` via `ancestral`, landmark `liver`; nervo sem nada → `@nerves` via `camada`, landmark `null`; plano de referência → `isenta`; `Femur.l` e `Femur.r` compartilham `femur`. Cobertura (dados reais): toda chave de ficha existe nos dados; 100% dos ids não-grupo fora de `references` resolvem para ficha com ≥ 1 problema com ≥ 2 sintomas; imprime as contagens por via.
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar + escrever as 15 reservas e 10 fichas (fígado, coração, pulmões, estômago, rim, encéfalo, fêmur, patela, joelho, bíceps). **Passo 4:** PASS; `npm run content` gera `public/data/content.json`.
- [ ] **Passo 5:** Commit `feat(conteudo): esquema, herança e índice de conteúdo`.

### Task 2: Navegação em níveis e destaque por conjunto

**Arquivos:** Criar `src/engine/content-index.ts`, `src/engine/navigation.ts`, `tests/engine/navigation.test.ts` · Alterar `src/engine/highlight.ts` (+ teste), `src/engine/batches.ts` (`setVisible(gid, on)`), `src/engine/materials.ts` + textura de estado em 2 canais (destaque, foco), `src/engine/engine.ts`, `tests/e2e/*.spec.ts` (usam `picked` onde precisam da peça crua)

**Interfaces — Produz:**
- `class ContentIndex { constructor(json); info(id): { own: Entry | null; inherited: Entry | null; via; landmark: string | null; description: string | null } }`
- `class Navigation { constructor(deps: { landmarkOf(id): string | null; isInside(id, ancestorId): boolean; parentOf(id): string | null }); targetFor(pickedId: string | null): string | null; focus(id): void; back(): void; home(): void; readonly path: string[]; readonly current: string | null; onChange(cb): () => void }`
- `HighlightController`: cada gid com centro e escala próprios (`boxOf(gid)`), mesma API `setTarget(gids)`.
- `Engine`: `info(id)`, `nameOf(id): { text: string; manual: boolean }`, `focus(id)`, `back()`, `home()`, `onFocus(cb)`, `focusPath`; ganchos `__atlas.picked`, `__atlas.focus(id)`, `__atlas.back()`, `__atlas.focusPath`.
- Foco: câmera voa (600 ms, `easeOutCubic`) enquadrando a caixa do alvo; estruturas fora do foco escurecem para 45%; peça-mãe cujas filhas ocupam a mesma caixa (IoU ≥ 0,9 — hoje só o fígado) some enquanto está em foco.

- [ ] **Passo 1: Testes que falham** — unitários: `targetFor` fora do foco devolve a parte reconhecível, dentro do foco devolve a peça, sem parte devolve a peça; `focus`/`back`/`home` mantêm `path`; `onChange` avisa; destaque de conjunto: duas peças distantes crescem cada uma em torno do próprio centro (o centro de cada uma não se move). e2e: passar o mouse no ventrículo esquerdo → `hovered === 'heart'`, `picked` = peça, todas as peças do coração crescem; clique → `focusPath = ['heart']`, e agora o hover no mesmo ponto devolve a peça; arrastar não foca; `Escape` volta; clique no fígado mostra os segmentos (um deles vira detectável); varredura da coxa com conjuntos acesos não deixa peça inalcançável (compara `picked`).
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS (suíte inteira).
- [ ] **Passo 5:** Commit `feat(navegacao): partes reconhecíveis, foco em níveis e destaque por conjunto`.

### Task 3: Interface — cartão, painel, trilha, créditos

**Arquivos:** Criar `src/ui/InfoCard.svelte` (substitui `HoverLabel.svelte`), `src/ui/DetailPanel.svelte`, `src/ui/Breadcrumb.svelte`, `src/ui/Credits.svelte` · Alterar `src/ui/LayerPanel.svelte` (controle de transparência da pele), `src/App.svelte`, `tests/e2e/ui.spec.ts`

- Cartão (perto do cursor): **nome**; `funcao`; "Um problema comum" + nome + sintomas em etiquetas; "clique para saber mais". Peça sem ficha própria: nome (com a marca "nome técnico em inglês" quando não for manual), "Faz parte de / relacionado a: ‹ficha herdada›" e o problema comum herdado, dizendo de onde vem.
- Painel (direita, no foco): nome, nome técnico, o que faz, todos os problemas com sintomas, curiosidade, lista de subpartes clicáveis, descrição automática marcada (só sem ficha própria), aviso médico, botão "Voltar".
- Trilha: `Corpo › Coração › …`, cada item clicável. Créditos: botão no rodapé abre o texto de `CREDITS.md` resumido (modelos + Wikipédia).

- [ ] **Passo 1: Testes e2e que falham** — hover no coração mostra "Coração", a função e "Um problema comum"; hover numa peça sem ficha mostra a marca de nome em inglês e "relacionado a"; clique abre o painel com ≥ 2 problemas e o aviso médico; subparte clicável foca; trilha mostra "Corpo › Coração" e clicar em "Corpo" volta; créditos citam Wikipédia, BodyParts3D e Z-Anatomy; controle da pele em "opaca" faz a pele responder ao mouse; nos dois temas o texto do cartão × fundo ≥ 4,5:1.
- [ ] **Passo 2:** FAIL. **Passo 3:** Implementar. **Passo 4:** PASS.
- [ ] **Passo 5:** Capturas do cartão e do painel + lista das fichas **enviadas ao dono** (o tom do conteúdo é decisão dele). Commit `feat(ui): cartão de hover, painel de detalhes, trilha e créditos`.

### Task 4: Conteúdo em lote (até ~80 fichas)

**Arquivos:** Criar/alterar `content/pt-BR/{orgaos,ossos,musculos,vasos,nervos,articulacoes,linfatico,cabeca}.json`

- [ ] Escrever por sistema, validando a cada arquivo com `npm run content` + testes de cobertura. Lista-alvo (chaves dos dados): órgãos — liver, stomach, pancreas, gallbladder, spleen, kidney, urinary-bladder, lungs, trachea, larynx, oesophagus, small-intestine, large-intestine, thyroid-gland, prostate, testis, tongue, eye, ear; coração e vasos — heart, aorta, arteries-of-heart, pulmonary-arteries, superior-vena-cava, femoral-artery, great-saphenous-vein, internal-jugular-vein; sistema nervoso — brain, cerebrum, cerebellum, brainstem, spinal-cord, sciatic-nerve, median-nerve, ulnar-nerve, radial-nerve, facial-nerve-vii, trigeminal-nerve-v, optic-nerve-ii, vagus-nerve-x; ossos — cranium, mandible, teeth, vertebral-column, ribs, sternum, clavicle, scapula, humerus, radius, ulna, hip-bone, sacrum, femur, patella, tibia, fibula, bones-of-foot; músculos — biceps-brachii-muscle, triceps-brachii-muscle, deltoid-muscle, pectoralis-major-muscle, rectus-abdominis-muscle, gluteus-maximus-muscle, trapezius-muscle, latissimus-dorsi-muscle, sternocleidomastoid-muscle, diaphragm, calcaneal-tendon; articulações — knee-joint, hip-joint, glenohumeral-joint, elbow-joint, ankle-joint, temporomandibular-joint; linfático — lymph-nodes, palatine-tonsil, thymus.
- [ ] Relatório de cobertura (quantas peças resolvem por via) em `docs/DECISIONS.md`. Commit por sistema.

### Task 5: Fechamento

- [ ] `npm test`, `check`, `test:e2e`, `bench`, `build` → PASS; capturas finais abertas e enviadas.
- [ ] `docs/DECISIONS.md` e memória atualizados; o que segue adiado dito em voz alta (tradução dos nomes das demais peças, DOF, opacidade das outras camadas, emendas da pele).
