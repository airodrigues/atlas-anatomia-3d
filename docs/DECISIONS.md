# Registro de decisões

Formato: data · decisão · motivo.

## 2026-11-19 — Design aprovado
- Stack: Three.js 0.187 (WebGPURenderer com fallback WebGL2) + TSL + Svelte 5 + Vite 8 + TypeScript strict — melhor teto visual para site; materiais por tecido feitos à mão.
- Raiz do projeto = esta pasta (`D:\IA\projetos\Medicine`).
- Download só do necessário do GitHub (API de árvore + raw), sem clonar 1,6 GB.
- Vista inicial: pele em vidro translúcido; músculos, articulações e linfático começam desligados.
- Pele em vidro não captura o hover.
- Aumento no hover proporcional ao tamanho (~5% grandes, até ~14% pequenas) + avanço para a câmera, 180 ms.
- Conteúdo N1 escrito em pt-BR (primeiro lote ~80), demais herdam via `content-parents.json` com reservas por região/sistema.
- Descrições N3 automáticas a partir do texto pt-PT do repositório, normalizadas para pt-BR, marcadas como automáticas.
- Ambiente futurista (laboratório holográfico) substitui o fundo neutro da spec §6.2.
- Qualidade máxima (preset Ultra fixo), só no PC do dono por enquanto.
- Sem subagentes: tudo executado na sessão principal.

## 2026-11-19 — Plano 1
- `svelte-check` 4.7 no Windows não resolve `.svelte` importado de `.ts` (drive em minúscula); contornado com `src/svelte-shims.d.ts`.
- TypeScript fixado em ~5.9 (compatibilidade com svelte-check; o TS 7 nativo ainda não é suportado).

### Exportação Blender (Task 4) — números reais
| Sistema | Estruturas | Grupos | Rótulos removidos | Triângulos | GLB bruto |
|---|---|---|---|---|---|
| skeletal | 982 | 31 | 966 | 1.633.483 | 26,2 MB |
| muscular | 683 | 95 | 0 | 2.323.575 | 41,5 MB |
| cardiovascular | 676 | 27 | 38 | 1.575.424 | 26,1 MB |
| nervous | 582 | 81 | 120 | 2.406.786 | 39,7 MB |
| joints | 413 | 62 | 0 | 358.055 | 6,7 MB |
| regions | 256 | 34 | 42 | 135.204 | 3,0 MB |
| lymphoid | 164 | 44 | 56 | 127.850 | 1,9 MB |
| visceral | 118 | 31 | 178 | 704.555 | 12,7 MB |
| references | 47 | 2 | 0 | 7.958 | 0,2 MB |
| **Total** | **3.921** | | | **9.272.890** | 158 MB |

- Total 3.921 vs 3.933 esperado (−0,3%, dentro de ±1%).
- Alinhamento: todos os sistemas em Y 0–1,75 m e X ±0,34 m (visceral 0,73–1,62 m, coerente com tronco). Corpo com ~1,75 m.

### Grupos que decidem camada/tecido (Task 4, Passo 6)
- cardiovascular: `Heart.g` → coração; `Venous system.g` → veias (inclui `Cardiac veins.g`, `Pulmonary veins.g`); `Arterial system.g` → artérias (inclui `Arteries of heart.g` — coronárias são artéria, não coração).
- nervous: `Central nervous system.g` (`Brain.g`, `Spinal cord.g`, `Meninges.g`) → camada encéfalo; `Peripheral nervous system.g` → nervos; `Sense organs.g` (`Eye.g`, `Ear.g`) → camada órgãos (olho/orelha).
- visceral: `Liver` é MESH com os 8 segmentos como filhos; `Lungs.g`, `Bronchi.g`, `Digestive canal.g`, `Salivary glands.g`, `Endocrine glands.g`, `Urinary system.g` (`Kidney.l/.r`).
- regions: `Hairs.g` → cabelo/pelos.
- skeletal: `Teeth.g` → dente; `Laryngeal cartilages.g`, `Nasal cartilages.g`, `Costal cartilages.g` → cartilagem.
- muscular: `Fasciae.g` → fáscia; `Bursae of * limb.g` e `Tendon sheaths of * limb.g` → bainha/bursa (tecido joint-capsule / tendon).
- lymphoid: `Spleen` → baço (camada linfático).
- Armadilhas confirmadas: "Sinus of frontal bone" (osso, não veia); "Intrarenal arteries of left kidney" (artéria, não rim); "Circumflex artery of heart" (artéria).

### Classificação (Task 6) — resultado nos dados reais
- 3.921 estruturas + 407 grupos; ids únicos; 4 estruturas NC (orelha interna).
- **Áreas de fixação muscular:** 705 objetos com sufixo `.o[n]l/r` e `.e[n]l/r` dentro do esqueleto — áreas onde os músculos se prendem no osso. Camada `attachments` (desligada por padrão). O campo `attachment` diz origem (`.o`) / inserção (`.e`), mas isso é **inferido** da convenção usual: nem `StaticMethods.cs`, `Settings.cs` nem os scripts Blender do repositório confirmam. Por isso os ids usam o sufixo cru, neutro (`diaphragm-o2-l`, `biceps-brachii-muscle-e-l`).
- Ossos: 218 · cartilagens: 31 (esqueleto) + 67 (articulações) · dentes: 28 · ligamentos: 308 · cápsulas/bursas: 38 + 78 · músculos: 475 · fáscias: 82 · tendões/bainhas: 48 · artérias: 427 · veias: 232 · coração: 17 · encéfalo/medula/meninges: 287 · nervos: 255 · olho: 32 · orelha: 8 · órgãos viscerais: 118 · linfático: 164 · pele: 250 + 6 pelos · referências: 47.

### `npm run assets` (Task 9) — primeira execução completa
- Do zero em ~34 s (com cache do Blender ~20 s). 3.921 estruturas, 407 grupos, 30 chunks × 3 LODs (valores finais após as camadas Fáscias e Membranas).
- **LOD0 = 42,7 MB** (alvo 40 MB, limite 70 MB) · todos os LODs = 84,6 MB.
- Região: braço (|x| > 0,19 m) é testado antes de perna (y < 0,85 m), porque as mãos pendem abaixo de 0,85 m.
- Chunks pequenos (< 1 MB: coração, linfático, vasos/nervos/ossos dos membros, referências) ficam como aviso — camadas naturalmente pequenas.
- Maiores chunks LOD0 (final): muscles-trunk 5,0 MB, attachments 4,6 MB, brain 3,9 MB, organs 3,1 MB, arteries-head 2,3 MB.

### Visualizador de validação (Task 10)
- Nova camada **Fáscias** (82 objetos), desligada por padrão: com os músculos ligados, as fáscias cobriam o corpo como um lençol.
- Validação visual conferida nas capturas `docs/visual/plano1-alinhamento-*.png` (frente, perfil, costas e costas com músculos — as quatro abertas e inspecionadas): esqueleto dentro dos músculos e da pele, órgãos dentro da caixa torácica, vasos e nervos acompanhando os ossos, pele cobrindo o corpo inteiro (sem buracos visíveis).
- Renderização via ANGLE/D3D11 na RTX 5080; 28 chunks LOD0 carregam em ~1–2 s localmente.
- Pendências visuais para o Plano 3: cabelo/pelos opacos e escuros; pele com retalhos (invólucro único soldado).

### Revisão final do Plano 1
- **Camada Membranas** (11 objetos: pleura, omentos maior/menor, mesocólon, mesoapêndice, foice do cérebro, tentório, dura espinhal, plexos coroides), desligada por padrão: a pleura cobria os pulmões e o omento maior cobria os intestinos.
- **Ids sem colisão:** colisão entre sistemas vira `<id>--<sistema>`; nome repetido no mesmo sistema vira `<id>-2`, `-3`… Resultado final: 0 ids com `--`.
- **Contagem por camada (final):** fixações 705 · músculos 601 · articulações 413 · artérias 427 · encéfalo/medula 281 · esqueleto 277 · pele 256 · nervos 255 · veias 232 · linfático 164 · órgãos 153 · fáscias 82 · referências 47 · coração 17 · membranas 11.
- **Objetos descartados pelo Blender além de rótulos e planos de corte** (malhas sem faces — curvas, eixos e auxiliares): "Take a picture" (esqueleto); "Ciliary body-curve.r", "Equator of eyeball.r", "External axis of eyeball", "Internal axis of eyeball.r", "Medulla-path", "Meridians of eyeball.r", "Zonular fibers-curve.r" (nervoso); "Mucosa of stomach", "Oesophagus-profile" (visceral); "Oesophagus-profile" (referências). Explicam a diferença de 3.921 para 3.933.
- **Build de produção** (`npm run build`) funciona; aviso de bundle de 706 kB (Three.js inteiro) — dividir no Plano 2.

## 2026-11-19 — Plano 2 (motor e hover)

### Spike WebGPU (descartável) — Edge, RTX 5080 Laptop ("nvidia blackwell"), 2560×1440, pixel ratio 1, sem pós
- WebGPU real + `BatchedMesh` com cor, visibilidade e matriz por instância: funciona.
- Tudo ligado (3.921 estruturas, 9,27 M triângulos): **4,3 ms/quadro** de GPU; camadas padrão: 3,7 ms. É um piso: sem sombras, pós ou resolução nativa.
- Detecção por leitura de 1 pixel do alvo de id: 1,5–4 ms, ids corretos.
- Mouse atravessa a pele de vidro só com `setBlendMode('id', BlendMode(MaterialBlending))` no MRT e a pele gravando `vec4(0)`.
- Um material compartilhado com `userData('idBase','float')` por lote funciona.
- Reserva WebGL2: renderiza e detecta com Y invertido na leitura; 17 ms por leitura (1ª ~800 ms).
- O Chromium do Playwright não tem WebGPU (falta `dxcompiler.dll`): testes e benchmark usam o Edge instalado (`channel: 'msedge'`).
- Fígado × segmentos: o fígado vence a detecção em 100% das amostras; segmentos ficam por dentro.

### Decisões
- **Orçamento "< 100 draw calls" substituído por tempo de quadro.** No WebGPU o `BatchedMesh` emite um `drawIndexed` por instância visível (3.922 com tudo ligado), e o custo medido é 4,3 ms.
- **Só LOD0 no motor por enquanto.** LOD1/LOD2 seguem sendo gerados; a troca (`setGeometryIdAt`) entra quando o medidor pedir.
- **Hover por peça** neste plano; a API de destaque já recebe conjuntos. Partes reconhecíveis (níveis de navegação) no Plano 4.
- **Sem MSAA na cena** (faria média de ids nas bordas); anti-serrilhado por pós.
- **Alvo `id` RGBA8:** r,g = gid; b = intensidade do destaque; material translúcido grava id inteiro (opacidade ≥ 0,5) ou nada.

### Motor em uso (fim do Plano 2) — números medidos
- **Benchmark** (`npm run bench`, Edge, WebGPU, todas as 3.921 estruturas — 9,27 M triângulos, 3.935 comandos de desenho — com contorno + bloom + FXAA):
  - 2560×1440, escala 1: quadro médio **5,4 ms** (≈ 185 FPS), p95 7,4 ms; detecção 4,4 ms.
  - **3840×2160 (escala 2, "4K nativo")**: quadro médio **4,8 ms** (≈ 208 FPS), p95 7,3 ms; detecção 4,1 ms.
  - 50 de 50 passagens do mouse acertaram uma estrutura. Relatório em `perf/REPORT.md`; bases em `perf/baseline-*.json`.
- Em uso normal (vsync a 144 Hz, tudo ligado): 144 FPS, detecção ≈ 7 ms (um quadro).
- A reserva WebGL2 (`?webgl`) renderiza e detecta (teste e2e).
- **Ajustes visuais do hover:** brilho quente 0,55 e bloom {0,7; raio 0,5}; contorno ciano aplicado depois do tom de cor (antes ficava branco sob o bloom).
- **Avanço em direção à câmera removido** (muda o design §5.3). Medição: com o avanço de 2 cm, a peça acesa tapava os vizinhos — numa varredura de 177 pontos, 11,9% divergiam do que estava sob o mouse parado e **6 de 65 estruturas ficavam inalcançáveis** (ex.: artéria femoral sobre o fêmur). Só com o aumento de 5–14% em torno do centro: 3,4% de divergência (bordas) e **nenhuma inalcançável**. A spec original pedia "ampliação ou avanço"; fica a ampliação. Teste de regressão: varredura na coxa (e2e).
- Com o mouse parado, o motor detecta de novo quando a câmera se move ou um bloco termina de carregar.
- O hover destaca a **malha apontada**; conjuntos (`engine.highlight(ids)`) já funcionam e serão usados pelos níveis de navegação do Plano 4.
- Nomes exibidos ainda em inglês (tradução é do Plano 4).

## 2026-11-20 — Plano 3 (visual, temas e modos)

### Pedido do dono
"Acho que o fundo preto não vai ficar muito bom, eu pensei em algo mais claro." → o ambiente vira **temas trocáveis**: `claro` (padrão) e `escuro` (holográfico), com todas as cores em fichas (`src/engine/themes.ts`).

### Spike visual (descartável) — Edge, RTX 5080 Laptop, 3840×2160, 3.921 estruturas
- Ambiente PMREM procedural + sombra 4096 + GTAO (meia resolução) + relevo por ruído + contorno/bloom/FXAA: **7,1 ms/quadro** (≈ 140 FPS). Com superamostragem 1,5× por cima (5760×3240): 9,3 ms.
- Detecção correta com o GTAO dentro da cadeia de pós (o alvo `id` continua ativo porque o contorno o usa).
- Close-up conferido: intestino com brilho úmido e osso com textura porosa legíveis.
- Achados: cabelo/pelos são malhas grosseiras; fundo quase branco "lava" os tecidos; pele de vidro some no claro; o brilho aditivo do hover quase não aparece no claro.

### Decisões
- **Camada própria "Cabelo e pelos"** (6 objetos), desligada por padrão.
- **Ambiente de estúdio procedural** no lugar do HDRI do Poly Haven; **relevo procedural no shader** no lugar de texturas KTX2/triplanar; **superamostragem + FXAA** no lugar de TAA. SSR, névoa volumétrica e DOF ficam para depois (ver tabela no plano 3).
- Contraste mínimo nas fichas de tema: contorno × fundo ≥ 3:1; texto × painel e × faixa do rodapé ≥ 4,5:1 (testado).
- Resolução de renderização: até 1,5× o `devicePixelRatio`, com teto de 12 MP por quadro.

### Resultado do Plano 3 — números medidos (Edge, WebGPU, todas as 3.921 estruturas, visual completo)
| Cenário | Resolução real | Quadro médio | FPS equivalente | Detecção sob o mouse |
|---|---|---|---|---|
| 2560×1440, escala 1 | 3840×2160 (8,3 MP, superamostragem 1,5×) | 6,3 ms | 159 | 6,5 ms |
| 3840×2160 (escala 2) | 4000×2250 (9,0 MP, superamostragem 1,04×) | 6,6 ms | 152 | 8,1 ms |

- Resoluções lidas de `stats().renderSize` no benchmark (`perf/REPORT.md`); os tempos variam ±5% entre execuções.
- Abertura: blocos das camadas iniciais em ~1,1 s; tela fluida em ~3,5 s (compilação dos programas de GPU).
- Pacote do site: página 50 kB + motor (Three.js) 1,0 MB carregado à parte.

### Decisões tomadas na execução
- **Fundo do tema composto no pós**, sobre a cena com fundo transparente: a cor do fundo é exatamente a da ficha. A pré-multiplicação é desfeita antes do ajuste de tom (senão a pele translúcida saía forte demais).
- **Tom de cor ACES**, não AgX: o AgX apagava as cores (conferido em captura) e o pedido é "cores realistas e brilhantes".
- **Presets de tecido como uniforms**: tecidos com o mesmo tipo de relevo compartilham o programa de GPU (abertura caiu de 7,6 s para ~3,5 s).
- **Teto de renderização em 9 MP** (o plano dizia 12): com 12 MP a detecção em 4K ficava em 17,6 ms (> 16 ms).
- **Sombra recalculada só quando algo muda** (peça em destaque, camada, bloco, tema, modo): metade dos triângulos por quadro com a cena parada.
- **Holográfico com materiais opacos** (sem mistura aditiva, que somaria ids), com cores próprias por tema (`holo` na ficha): no escuro, miolo escuro com borda ciano luminosa; no claro, modelo monocromático claro (a primeira versão virava uma silhueta marrom ilegível). **Atlas** = 55% iluminado + 45% cor própria.
- **Contorno só por fora da peça**; em peças de 1–2 px o contorno domina (acendem na cor do contorno).
- **Pele de vidro** com opacidade por ângulo (de frente 6–10%, na borda 50–60%), sem verniz.
- Câmera inicial em y = 1,0 m a 3,2 m, para a plataforma aparecer.

### Segue adiado (dito em voz alta)
- SSR, névoa volumétrica, DOF (Plano 4, modo foco), troca de LOD (6 ms em 4K com tudo ligado), HDRI real e texturas CC0 (se algum tecido não convencer), invólucro de pele soldado — **defeito visível:** as bordas dos retalhos de pele aparecem como linhas finas ovais na cintura, nos braços e no pescoço (visíveis nas capturas de tórax e close dos dois temas).
- `setLayerOpacity` agora também atualiza quem projeta sombra; a sombra sob demanda tem teste (forçar o recálculo não muda a imagem após camada, modo, tema, opacidade e fim de destaque).
- Peças longas e finas se deslocam alguns pixels ao crescer em torno do centro da caixa.
- Manchas vermelho-escuras em alguns músculos: superfícies sobrepostas na geometria de origem.
- Nomes ainda em inglês; rótulo do hover provisório (Plano 4).

## 2026-11-20 — Plano 4 (conteúdo, navegação em níveis e interface)

### Medições que decidiram o plano
- **Nomes em português do Z-Anatomy não são confiáveis:** em 56 títulos amostrados, ~24 (≈ 43%) errados (título do órgão maior, tradução automática ruim, lixo). 604 de 2.249 nomes não têm arquivo.
- Primeiros parágrafos: 1.475 utilizáveis de 1.644, mas vários descrevem a estrutura maior.

### O que foi entregue
- **78 fichas escritas à mão** em `content/pt-BR/` (órgãos, coração e vasos, sistema nervoso, ossos, músculos, articulações, linfático) + **15 reservas por camada**. Todas `revisado: false`.
- **Cobertura (3.921 peças):** ficha própria 73 · regra de órgão 118 · ancestral com ficha 1.701 · reserva da camada 1.982 · isentas (planos de referência) 47. Ou seja, 1.892 peças chegam a uma ficha específica; 100% das não isentas chegam a um problema com sintomas (teste).
  - Das 1.701 "por ancestral", 288 são **ramos de vasos e nervos que herdam o conteúdo do tronco** (a relação é "ramo de", não "parte de"); o restante são partes de fato (peças do encéfalo, do coração, ossos de um grupo, áreas de fixação).
  - **1.430 peças pertencem a uma parte reconhecível** (o hover fora do foco destaca a parte inteira); as demais são o próprio alvo.
- **Navegação em níveis:** fora do foco o mouse destaca a parte reconhecível inteira; o clique entra, abre o painel e libera as peças; Esc e a trilha voltam. Entrar no fígado esconde a peça-mãe e mostra os 8 segmentos.
- **Interface:** cartão de hover (nome, função, "um problema comum" com sintomas), painel de detalhes, trilha, créditos (com a Wikipédia), "Pele opaca".

### Decisões
- **Só nome escrito à mão é mostrado como português** (regra do Plano 4; o Plano 5 acrescentou o dicionário de nomes). As demais peças aparecem com o nome técnico em inglês e a marca "nome técnico em inglês". A tradução dos ~2.250 nomes é trabalho próprio, por sistema.
- **Descrição automática só no painel**, marcada (Wikipédia, tradução automática, pode descrever a estrutura maior). Nunca no cartão.
- **"Um problema comum"**, não "o principal risco": não há como afirmar aqui qual é o mais frequente. Sem números de prevalência e sem orientação de tratamento.
- **Chave de conteúdo = nome-base**; esquerdo e direito compartilham a ficha. Chave que não existe nos dados reprova o build.
- **Regra de órgão com limite de palavra:** "epigastric" (parede do abdome) casava com "gastric" e herdava do estômago; corrigido com teste. "Suprarenal" não herda do rim.
- **Destaque de conjunto:** cada peça cresce em torno do próprio centro (centro comum deslocaria as pontas de grupos grandes e taparia vizinhos). A varredura de alcance continua passando com conjuntos acesos.
- **Em vasos e nervos, ramo não é parte:** a hierarquia põe a artéria dorsal do pé sob a femoral e a renal sob a aorta. Uma peça dessas camadas só sobe para uma parte reconhecível passando apenas por grupos; ramo de malha mantém o próprio nome e herda só o conteúdo. O tronco com ficha acende sozinho, sem os ramos.
- **Lado com concordância neutra:** "Patela (lado esquerdo)", não "Patela (esquerdo)".
- **Custo de um conjunto grande aceso** (cérebro, 169 peças, tudo ligado, 1440p): 6,97 ms contra 6,59 ms com nada aceso.
- **Clique ≠ arrasto:** clique = soltar a menos de 5 px e 400 ms; arrastar não entra em foco.
- **DOF substituído** por escurecer para 45% o que está fora do foco. **Opacidade por camada:** só "Pele opaca" por enquanto.
- Áreas de fixação herdam a ficha do músculo correspondente e pertencem ao osso em que estão; não são rotuladas como origem/inserção.

### Para o dono decidir
- Alguns itens listados como "sintomas" são avisos, não sintomas (ex.: "A ruptura é uma emergência", "Mais comum com o avanço da idade", "Costuma não dar sintomas"). Mantidos por serem úteis a um leigo; reescrever ou separar num campo próprio é decisão de conteúdo. **Decidido pelo dono em 2026-11-20: separar, numa linha "Bom saber"** (ver o fim do Plano 6).

### Segue adiado
- (Feito no Plano 5) Tradução para pt-BR dos nomes das peças sem ficha. Fichas para mais partes (meta do design: 250–300); revisão do conteúdo por profissional de saúde.
- DOF real, opacidade das demais camadas, emendas da pele, peças longas que se deslocam ao acender, SSR, névoa volumétrica, LOD.

### Números finais do Plano 4 (Edge, WebGPU, tudo ligado)
- 2560×1440: 6,5 ms/quadro (155 FPS), detecção 4,2 ms · 4K: 6,9 ms (146 FPS), detecção 8,2 ms.
- Testes: 144 de lógica/pipeline, 51 de navegador, benchmark nas duas resoluções, build (página 59 kB + motor 1,0 MB).

## Plano 5 — Nomes das peças em português (2026-11-20)

### O que ficou pronto
- **Todas as peças têm nome decidido:** 78 chaves com nome da ficha, **2.181 traduzidas** no dicionário (`content/pt-BR/nomes/*.json`, inclui 68 das três regras mecânicas) e **3 exceções** que ficam em inglês com motivo registrado (`_manter-em-ingles.json`): `?x` e `????????` (a fonte não traz nome) e `Frenula capsulae` (termo latino que não tive como conferir).
- **Origem do nome em três estados:** `ficha` · `traduzido` (dicionário, sem revisão) · `ingles` (exceção, com a etiqueta "nome técnico em inglês"). Sob um nome traduzido, o cartão e o painel mostram "Em inglês: …" para conferência; o painel acrescenta "tradução não revisada".
- **Áreas de fixação** (705 peças que compartilham o nome do músculo) aparecem como "Área de fixação: <músculo>". Antes mostravam o nome puro do músculo, em inglês.
- **Trilha** encurta nomes longos com reticências (o nome inteiro fica na dica e no painel). **Créditos** citam a tradução.

### Decisões
- **Dicionário escrito à mão, um nome por linha.** Sem tradução palavra a palavra e sem os títulos em português do Z-Anatomy (medidos no Plano 4: ~43% errados). Regras automáticas só para `Intervertebral disc X-Y`, `Nucleus pulposus X-Y` e `Vertebra Xn`, em que a parte variável é um código.
- **`structures.json` não muda:** `display` e `base` seguem em inglês (as regras de órgão, as descrições automáticas e os testes dependem deles). Os nomes vão em `content.json → names`, por nome-base.
- **Nomenclatura:** Terminologia Anatômica usada no Brasil (fibular, hálux, tíreo-hióideo, mentual, piramidal para o *triquetrum*, bolsa para *bursa*, valva/válvula/cúspide). Quatro escolhas pensando no leigo: **"Cólon"** em vez de "colo"; **"medula espinhal"** (como na ficha); **"cintura escapular/pélvica"** em vez de "cíngulo"; **"Orelha interna (ouvido interno)"**. Parênteses de apoio em poucos casos: "(polegar)", "(hálux)", "(cristalino)", "(mitral)", "(tricúspide)", "(vesícula seminal)".
- **Ligamentos do carpo:** formas usadas na cirurgia da mão no Brasil (escafolunar, lunopiramidal, radioescafocapitato, ulnopiramidal). É o subconjunto em que tenho menos segurança.
- **Sulcos do córtex com rótulo abreviado na fonte** (`Lat_Fis-ant-Horizont`, `Sulcus interm_prim-Jensen`): são rótulos do atlas de Destrieux; traduzidos por extenso ("Sulco lateral (ramo horizontal do segmento anterior)").
- **Lado:** o sufixo "(lado esquerdo/direito)" some quando o nome já diz o lado ("Artéria testicular direita").

### Verificações automáticas (`npm run content` reprova o build)
Toda chave decidida · chave desconhecida, repetida ou que já tem ficha · termo principal (`… artery` → "Artéria …", com número) · concordância inglês → português de lado, posição, profundidade, ordinais e códigos (`C3-C4`, `BVIII`, `M1`, `(VI)`) · lado ou posição que só existe no português · resíduo de inglês · gênero dos adjetivos junto ao termo principal · dois nomes em inglês com o mesmo nome em português. Uma dispensa registrada: "Concha nasal inferior" (sem "osso").

**Limite:** essas verificações pegam deslize de digitação; não dizem se o termo está certo.

### Medição externa (dicionário inteiro contra o Wikidata)
- Uma consulta baixou os 5.276 itens do Wikidata com identificador da Terminologia Anatômica (TA98); 1.432 têm rótulo em português. O cruzamento foi feito pelo rótulo principal em inglês, idêntico ao nome da fonte (sem usar apelidos, que trazem homônimos).
- **423 dos 2.113 nomes do dicionário são comparáveis. 349 (82,5%) são idênticos** ao rótulo em português, ignorando maiúsculas, acentos e parênteses.
- **As 74 diferenças, lidas uma a uma:**
  - 58 são outra forma do mesmo termo, em geral a de Portugal ou a popular contra a da Terminologia Anatômica brasileira ("Arco da aorta" × "arco aórtico", "Linfonodo" × "gânglio linfático", "Cílios" × "pestana", "Músculo infraespinal" × "infraespinhal", "Trígono femoral" × "triângulo femoral");
  - 8 só diferem em singular/plural (o Wikidata rotula no singular conceitos que a fonte traz no plural);
  - 7 são itens do Wikidata que apontam para outra estrutura ou trazem rótulo duvidoso ("Palmar branch of ulnar nerve" → "Palmar curto"; "Occipital lobe" → "lóbulo occipital");
  - 1 trouxe um nome mais conhecido, que acrescentei: "Músculo puboanal (puborretal)".
- **Nenhum erro meu encontrado nos 423.** Limite desta medição: o Wikidata cobre os termos comuns; quase não cobre o subconjunto mais arriscado (ligamentos do carpo e do tarso, sulcos do córtex, bainhas tendíneas e bolsas), que segue sem conferência externa.
- Uma primeira tentativa por amostra (112 nomes, uma busca por nome) esbarrou no limite de taxa do Wikidata e só comparou 21 nomes (15 idênticos, 6 variantes); foi substituída pela consulta única acima.
- **Releitura própria:** 80 pares sorteados, lidos um a um, sem erro encontrado. Da auto-revisão do conjunto saíram 5 correções ("espinotetal", "Sulco intermédio primeiro", dois nomes de orelha, "vesícula seminal") e 1 exceção.
- **Não houve revisão por especialista.** O que se sustenta é: nenhum erro achado em 423 nomes conferidos por fora e 80 relidos; não "sem erros".

### Números (Edge, WebGPU)
- Testes: 156 de lógica/pipeline, 52 de navegador, benchmark nas duas resoluções, build (página 59,5 kB + motor 1,0 MB). Desempenho sem mudança (só texto).

### Segue adiado
- Revisão dos nomes e das fichas por profissional de saúde; fichas para mais partes (meta do design: 250–300); sinônimos populares por peça.

## Plano 6 — Mais fichas (2026-11-20)

### O que ficou pronto
- **279 fichas** (eram 78), dentro da meta de 250–300 do design, mais as 15 reservas por camada. Cinco lotes: órgãos e sentidos (41), coração, vasos e linfonodos (36 + 3 do piloto), sistema nervoso (39), ossos e articulações (38), músculos, bolsas, fáscias, unhas e cabelos (44).
- **Cobertura das 3.921 peças:** as que caíam na ficha genérica da camada baixaram de **1.982 para 493**. Hoje 3.381 chegam a uma ficha específica (282 própria, 114 por regra de órgão, 2.985 por ancestral); 47 seguem isentas (planos de referência).
- Sob o nome popular da ficha aparece o nome técnico em português do dicionário quando é diferente ("Apêndice" → "Apêndice vermiforme").

### Decisões
- **Dar conteúdo ≠ ser alvo do mouse.** Até aqui toda ficha virava também parte reconhecível: fichas de átrio, lobo ou ligamento "roubariam" o destaque de Coração, Cérebro e Joelho, e uma ficha de "Músculos da mão" faria um toque acender dezenas de peças. O campo opcional `alvoDoMouse: false` marca a ficha de **parte interna** ou de **conjunto amplo**: ela dá conteúdo, mas fora do foco o mouse continua destacando a parte maior (ou cada peça, se não houver uma). Dentro do foco a peça responde com a própria ficha — é a navegação em níveis que já existia.
- **Os alvos do mouse só mudam de propósito.** `tests/content/alvos.json` guarda o retrato "parte reconhecível → nº de estruturas"; um teste compara a cada build. Dos 201 itens novos, só 4 são alvos novos, todos conjuntos pequenos e independentes: faringe, hipófise, paratireoides e pênis. Nenhum alvo anterior mudou.
- **Ficha e dicionário convivem.** A regra "chave do dicionário que já tem ficha é erro" (Plano 5) foi retirada: ela obrigaria a apagar nomes já conferidos. O nome da ficha vence; o do dicionário vira o nome técnico.
- **Escolha por reconhecimento, não por ganho de cobertura.** Entraram partes que um leigo procura (câmaras e valvas do coração, lobos do cérebro, ligamentos do joelho, tímpano, apêndice) e conjuntos que dão conteúdo pertinente às peças pequenas (flexores do antebraço, articulações da mão, discos). **Onde não havia um problema conhecido para citar com honestidade, não escrevi ficha** (por exemplo: corpo caloso, osso hioide, artéria radial, glândula seminal, veia cefálica); essas peças seguem herdando.
- **Regra de redação verificada no build** (`lintWording`): nos problemas e sintomas não entram números, nem "mais comum / principal", nem orientação de tratamento. A regra pegou um item antigo ("Mais comum com o avanço da idade", no fêmur), reescrito.
- **Sem estrutura própria no modelo:** quadríceps, tríceps sural, masseter e bíceps femoral só existem como peças separadas ou áreas de fixação; as fichas foram para os grupos que os contêm ("Músculos da frente da coxa (quadríceps)", "Músculos da panturrilha", "Músculos da mastigação", "Músculos de trás da coxa"). A valva mitral só tem um folheto modelado; a ficha diz "Valva mitral (folheto posterior)".
- **Não adicionei fichas às artérias poplítea e tibiais**: não tinha problema próprio a citar, e isso mantém a herança "artéria dorsal do pé → artéria femoral" coberta por teste.

### Limites
- **Nenhuma ficha foi revisada por profissional de saúde** (`revisado: false` em todas). São 201 textos novos com afirmações médicas: o risco de erro cresceu junto com a cobertura.
- Fiz uma releitura completa e ajustei três frases que afirmavam frequência ("o mais usado", "onde mais se formam"). Uma simplificação conhecida: "canelite" está na ficha dos músculos da frente da perna, embora a dor na canela de quem corre envolva também músculos de trás.
- (Resolvido abaixo, em "Bom saber") Alguns itens na lista de sintomas eram avisos ("Costuma não dar sintomas", "Melhora sozinha em alguns dias").
- A pele continua quase toda na ficha genérica (regiões do corpo não têm doença própria que valha uma ficha).

### Abrir a ficha de onde a peça herda
- Uma peça que herda de uma ficha de conjunto e não pertence a nenhuma parte reconhecível (o sóleo, um ligamento da mão) abria como "Corpo › peça", sem caminho para o conjunto: o texto completo de cerca de 50 fichas ficava inalcançável pelo mouse. No painel, **"Esta peça está relacionada a: X" virou um botão** que entra na estrutura dona da ficha (o ancestral; na regra de órgão e nas áreas de fixação, a estrutura com essa ficha, do mesmo lado quando há).
- Rótulos: "Um problema comum (músculos da frente da coxa)" — sem o parêntese de apoio e sem forçar minúsculas em nomes próprios ("polígono de Willis"). O nome técnico do dicionário não aparece quando só repetiria o nome ("Osso frontal" sob "Osso frontal (testa)").
- `npm run alvos` compara os alvos do mouse com o retrato; `npm run alvos -- gravar` regrava (só em mudança deliberada).

### Números (Edge, WebGPU)
- Testes: 166 de lógica/pipeline, 54 de navegador, build (página 59,6 kB + motor 1,0 MB). Desempenho sem mudança (só dados e texto).
- Numa das rodadas completas dois testes de navegador falharam (destaque da parte inteira; varredura na coxa); passaram isolados e na rodada completa seguinte. A máquina estava dividida com outra sessão; trato como instabilidade de tempo, não confirmada como tal.

### "Bom saber": observações fora da lista de sintomas (decisão do dono, 2026-11-20)
- **Público, nas palavras do dono:** leigos, crianças e adolescentes; algo visual que passe o mínimo de informação. Depois entra um aviso de que o conteúdo é genérico e de que é preciso consultar um médico ou especialista para se aprofundar.
- **Campo novo por problema:** `bomSaber` (até 2 itens). **Regra de classificação:** sintoma é o que a pessoa sente ou vê, inclusive como ele se comporta ("melhora com o repouso", "piora ao subir escadas"); "Bom saber" é não dar sintomas, como evolui, quando costuma surgir, como se descobre e alerta de emergência. Nunca orientação de cuidado.
- **Migração:** 67 itens em 63 dos 457 problemas, por tabela explícita (ficha, problema, texto exato). Os "…; é uma emergência" foram divididos em sintoma + "É uma emergência". Dois textos mudaram: o do sangramento nasal perdeu a instrução de apertar o nariz, e o da costocondrite deixou de tranquilizar ("sem falta de ar") e passou a alertar ("dor no peito com falta de ar ou suor frio é outro quadro e é uma emergência").
- **Mínimo de sintomas:** passou de 2 para 1 por problema, desde que sintomas e "Bom saber" somem 2. **Seis problemas ficaram com um sintoma só** (aneurismas, prolapso da valva mitral, infertilidade masculina, obstrução do ducto, ínguas): o resto do que havia neles era observação.
- **Onde aparece:** no cartão (uma linha, só do primeiro problema) e no painel (sob cada problema). Sem a linha no cartão, "É uma emergência" sumiria da superfície mais vista.
- **A regra passou a ser verificada no build:** emergência, "não dá sintomas", "costuma não", "sozinho/a", "em alguns dias/semanas/meses" e "precisa de avaliação" não podem ficar entre os sintomas.
- **Cobertura da revisão:** duas varreduras por padrão (91 e 52 candidatos, lidos um a um) sobre os 1.369 itens. Os demais não foram relidos nesta tarefa; pode haver observação que os padrões não pegam.
- A dica do cartão passou a dizer "Clique nesta parte do corpo para saber mais": o cartão acompanha o mouse e não é clicável, e a frase antiga ("Clique para saber mais") parecia um botão.
- **Mesma condição, mesmo alerta:** a migração só separou o alerta onde ele já estava escrito, e por isso ele existia nas fichas antigas e faltava nas novas da mesma condição. Copiei a linha em 9 casos: infarto (coração, ventrículo esquerdo), embolia pulmonar (tronco pulmonar), dissecção (aorta torácica), engasgo (epiglote), apendicite (apêndice) e aneurisma (arco, aorta abdominal, cerebral). **Não acrescentei alerta a condições que nunca tiveram um** (AVC, meningite, descolamento de retina, trombose): isso é conteúdo médico novo e fica para o dono decidir.
- **Cartão sempre inteiro na tela:** o limite de baixo passou a usar a altura medida do cartão (antes era um número fixo), porque "Bom saber" e a dica de clique são as últimas linhas. Teste com o cartão perto da borda de baixo, em peça com ficha e em peça que herda.
- Testes: 168 de lógica/pipeline, 56 de navegador, build.

### Alerta de emergência como regra do build (pedido do dono, 2026-11-20)
- **O alerta deixou de depender de alguém lembrar.** `ALERTA_OBRIGATORIO` (em `tools/content/schema.ts`) lista as condições que são urgentes pelo próprio nome; o build reprova o problema que casa com a lista e não traz uma linha de alerta em "Bom saber". A regra pegava o alerta fora do lugar, mas não a falta dele.
- **35 alertas acrescentados**, sempre com frases que já existiam nas fichas:
  - "É uma emergência": AVC em todos os nomes e fichas (18), meningite, epiglotite, descolamento de retina, tromboses (venosa profunda, cerebral, da jugular, das veias cavas — 7), hematoma subdural, lesão da medula, síndrome da cauda equina e lesão de artéria em fratura ou luxação (2).
  - Costocondrite nas fichas de costelas e esterno: a mesma linha que já estava na ficha das cartilagens ("Dor no peito com falta de ar ou suor frio é outro quadro e é uma emergência").
- **Ficaram de fora, de propósito:** condições crônicas com forma aguda ou urgentes "só se acontecer X" — asma, glaucoma, hérnias (quando encarceram), insuficiência adrenal, hipertensão portal, epilepsia, isquemia mesentérica, pancreatite, arterite temporal. Elas pediriam frases condicionais novas, que são conteúdo médico a mais.
- **Limite:** isto é triagem escrita sem revisão de profissional de saúde. **A ausência da linha não quer dizer "não é urgente"**; o aviso geral do site precisa dizer isso.
- Testes: 169 de lógica/pipeline, 57 de navegador, build.

## Câmera: subir e descer pelo corpo e zoom onde o mouse aponta (pedido do dono, 2026-11-20)

**Problema relatado:** arrastar gira (horizontal) e inclina (vertical), o que é para manter; mas o zoom ia sempre para o centro do corpo, e não havia como aproximar a cabeça ou os pés.

- **A roda do mouse aproxima o ponto sob o cursor** (`zoomToCursor` do OrbitControls). Antes o zoom ia para o alvo fixo da câmera, no meio do tronco.
- **Controle lateral de altura** ("Cabeça" ▲ barra ▼ "Pés"), ao lado do painel de camadas: move câmera e alvo juntos na vertical, então o ângulo e o zoom ficam como estavam. A faixa vem da caixa da pele (dos pés ao topo da cabeça); os planos de referência, maiores que o corpo, não entram.
- **Botão "Recentrar"**: volta à vista inicial (ou reenquadra a parte em foco). Necessário porque o zoom no cursor e o arrasto com o botão direito podem deixar a vista fora de centro, e o Esc não é descobrível por uma criança.
- **"Voltar" devolve a vista escolhida.** Antes, sair de uma parte levava sempre ao corpo inteiro: quem tinha subido até a cabeça, clicado numa peça e voltado perdia a posição. Agora a vista é guardada ao entrar em foco a partir do corpo. Esc na raiz e "Recentrar" continuam indo à vista inicial.
- **Sincronia em mão única:** o motor avisa a altura e o controle só comanda quando o usuário mexe. Se a câmera sair da faixa, o marcador para na ponta; a câmera nunca é puxada de volta.
- **Limites de zoom:** 8 cm a 6 m, para não atravessar a peça nem perder o corpo de vista.
- **Correção de passagem:** clicar com o botão direito sobre uma peça entrava em foco; agora só o botão principal entra (o direito arrasta a vista).
- **Passo do controle:** contínuo. Com passo de 1 cm a barra parava 1 cm antes do topo (pego por teste).
- **Efeito conhecido do zoom no cursor:** o centro do giro acompanha o ponto aproximado e pode sair do eixo do corpo (por exemplo, depois de aproximar uma mão). É o esperado ao olhar de perto; "Recentrar" desfaz.
- Testes: 173 de lógica/pipeline, 62 de navegador (5 novos da câmera: zoom no crânio e nos pés, controle lateral, arrasto preservado, voltar à vista escolhida, botão direito e posição do controle em 1024×768), build.

## Aviso geral do site (2026-11-20) — texto aprovado pelo dono em 2026-11-20

- **Onde aparece:** na primeira visita, por cima de tudo, e depois pelo link "Ler o aviso" no rodapé. Na primeira visita só o botão "Entendi" fecha (clicar fora não); reaberto pelo rodapé, clicar fora também fecha. O registro de leitura fica no navegador (`atlas.aviso`); mudar `AVISO_VERSION` em `src/ui/names.ts` faz o aviso reaparecer para todos. O texto está em `src/ui/Disclaimer.svelte`.
- **Texto (rascunho meu, para leigos, crianças e adolescentes):** "Antes de explorar" — o atlas é para aprender; as informações são gerais e resumidas; não serve para descobrir se alguém está doente nem para decidir o que fazer (para isso, médico ou outro profissional de saúde); "É uma emergência" é para procurar ajuda na hora, e a falta da frase não quer dizer que não seja urgente; textos e nomes ainda não revisados por profissional de saúde; em caso de mal-estar, avisar um adulto e ligar para o SAMU, 192.
- **Aprovado pelo dono ("Aprovo o texto"):** o texto como está, incluindo o telefone do SAMU (192), a frase de que o conteúdo não foi revisado, o título "Antes de explorar" e o botão "Entendi".
- **Testes:** os testes de navegador começam com o aviso já lido (configuração do Playwright); `tests/e2e/aviso.spec.ts` simula a primeira visita (aparece, diz o essencial, cabe na tela, não volta depois de "Entendi", reabre pelo rodapé).
- **Correção de teste:** um teste da câmera conferia a posição antes de o voo começar e falhava de vez em quando; a espera foi corrigida (4 rodadas seguidas sem falha).
- Testes: 173 de lógica/pipeline, 65 de navegador, benchmark nas duas resoluções, build.

## Corpo feminino (Plano 8, 2026-11-20) — pedido do dono

**Pedido:** "é imprescindível que tenhamos também um feminino, alguns órgãos são diferentes com doenças e sintomas diferentes". O dono aprovou baixar os arquivos e seguir o caminho A: órgãos femininos sobre o corpo atual, com um seletor.

- **Por que não havia:** a fonte dos modelos (Z-Anatomy, sobre o BodyParts3D) é um único corpo masculino. Não encontrei corpo feminino completo e aberto com o mesmo detalhe.
- **Fonte usada:** HRA 3D Reference Object Library (HuBMAP), feita a partir do Visible Human Female, CC BY 4.0. Foram baixados 11 arquivos (61 MB, em `vendor/hra-feminino/`, fora do git); o atlas usa 7: útero, ovários, tubas uterinas e mamas. O pipeline baixa esses 7 e confere a soma SHA-256 de cada um (`tools/pipeline/female/source.ts`): se a origem mudar, ele para.
- **O que a HRA não tem** (conferido na lista oficial de órgãos): vagina, vulva e uretra femininas. Só existe a "junção cervicovaginal", a parte de cima da vagina, que entrou como "Vagina (parte de cima)".
- **Não usados:** pele, pelve e bexiga da HRA (o corpo-base já tem; a pele dela não encaixa no nosso corpo) e a placenta (fora do escopo).

### Encaixe (`tools/pipeline/female/`)
- Os dois corpos usam metros, Y para cima, +X = lado esquerdo, +Z = frente; só muda a origem.
- **Pelve:** translação fixa (x +0,015, y +0,851, z +0,029), escolhida para o útero ficar sobre a bexiga e à frente do reto do corpo-base. Ovários e tubas ficam ao lado dos vasos ilíacos.
- **Mamas:** só transladar não serve (bordas soltas, lobos dentro do músculo peitoral). Cada mama é alinhada pelo mamilo e "assentada" sobre a pele do tórax: cada ponto mantém a altura acima do fundo da mama e passa a medi-la a partir da nossa pele. A espessura foi reduzida a 60% (a doadora era obesa) e afina até zero a 2 cm da borda. A peça de gordura da origem é a mama vista de fora e fica na camada da pele; lobos, ductos, seios lactíferos e ligamentos ficam nos órgãos.
- **Pele genital:** a região urogenital da nossa pele é a genitália masculina. No feminino ela some e entra um fechamento neutro: uma ponte lisa que continua a pele vizinha (preenchimento por difusão num mapa de alturas visto de frente). A primeira tentativa, relaxar a malha masculina com a borda presa, deixava a superfície afundada e foi descartada.
- **Uretra feminina:** tubo reto de 4 cm a partir do colo da bexiga. Cortar a uretra masculina não servia: ela desce 2 cm e vira para a frente.
- **Simplificação:** as peças da origem chegam a 370 mil triângulos; cada uma tem um teto. Total: 32 peças, 123 mil triângulos.

### Dados
- `Structure.sex`: `f` para as peças femininas (32 malhas e 4 grupos); `m` para o que só existe ou só tem forma no corpo masculino (37): sistema genital masculino, uretra, pele urogenital, vasos do pênis e testiculares, e os vasos pudendos externos e o ramo genital do nervo genitofemoral, que no corpo-base descem até o escroto e ficariam para fora da pele feminina.
- As peças femininas ficam em chunks próprios (`organs-female` 0,48 MB, `skin-female` 0,14 MB), que só o corpo feminino baixa. As raízes femininas são penduradas em grupos que já existiam (sistemas genitais, sistema urinário, regiões do períneo).
- Licença por peça: CC BY 4.0 com crédito da HRA; as peças geradas aqui seguem a licença do corpo-base.

### Motor e interface
- `engine.setBody`: as peças do outro corpo ficam num conjunto de escondidas separado do conjunto do foco, e por isso sair de uma parte nunca as reexibe. Elas ficam fora do mouse, do destaque, do enquadramento, das subpartes e do botão "relacionado". Quem está dentro de uma parte que não existe no outro corpo volta ao corpo inteiro.
- Seletor "Corpo: Masculino | Feminino" no topo do painel, lembrado no navegador; `?corpo=feminino` no endereço ganha da lembrança. **Padrão: masculino** (decisão minha; apresentada ao dono, sem objeção).
- No feminino, uma nota fica sempre à vista: os órgãos vêm de outro modelo, posição, tamanho e formato são aproximados, não há vulva e da vagina só aparece a parte de cima.
- **Janela de corte no foco (novo, vale para os dois corpos):** o útero ficava invisível atrás do intestino e da bexiga, e não há como desligar só o intestino. Agora, dentro de uma parte de até 13 cm de raio, o que está fora do foco e na frente dela (entre a câmera e o centro da parte) não é desenhado nem pego pelo mouse. O mesmo vale para próstata, pâncreas e rins. Partes maiores (um sistema inteiro) não abrem janela. Custo e como foi contornado: com o corte em todos os materiais o tempo todo, o giro com tudo ligado passava de 6,5 ms para 9 ms; recompilar os materiais ao entrar e sair do foco travava a imagem (um teste da câmera pegou). Ficou assim: cada material tem duas versões, sem e com corte, e os lotes trocam de versão sem recompilar. A versão com corte é mostrada uma vez logo depois de cada carga, com raio zero, para ser compilada ali (medido: sem isso a primeira entrada numa parte travava cerca de 1,3 s no meio do voo da câmera; com isso, 40 ms). A página só se considera pronta nos testes depois dessa preparação. Trocar de modo ou de opacidade refaz os materiais e dispara a preparação de novo (medido: entrada em foco depois de Atlas → Realista, 152 ms sem isso e 5 ms com isso).
  - **Custo que sobrou:** a preparação não some, muda de lugar. Medido em 1600×900: os blocos terminam de carregar entre 1,1 e 3,2 s e a placa de vídeo termina a preparação perto dos 5 s, ou seja, cerca de 1,5 s a mais em que a imagem pode ficar parada logo depois de aparecer. Trocar de corpo ou ligar uma camada paga uma versão menor disso.
  - **Limite conhecido:** quem troca de modo ou de opacidade estando dentro de uma parte com a janela aberta paga uma travada única ao sair dela (preparar a outra versão ali faria a imagem piscar).
  - Conferido também na reserva WebGL (`?webgl&corpo=feminino`): dentro do útero o mouse pega o fundo do útero; fora, o jejuno.

### Conteúdo
- 23 nomes em pt-BR (`content/pt-BR/nomes/feminino.json`) e 9 fichas (`content/pt-BR/feminino.json`): sistema genital feminino, útero, colo do útero, vagina (parte de cima), ovário, tuba uterina, mama, uretra e região da vulva. A ficha da região da vulva diz que ela não está desenhada.
- Diferenças em órgãos que os dois têm, como linhas de "Bom saber": infarto em mulheres (pode vir sem dor forte no peito), infecção urinária (uretra curta), osteoporose depois da menopausa.
- Alertas obrigatórios novos: gravidez ectópica e torção do ovário.
- Alvos do mouse: 10 novos (útero, ovários, tubas, vagina, mamas, região da vulva); nenhum dos 111 anteriores mudou.

### Limites conhecidos
- O corpo-base continua masculino: bacia, silhueta, músculos e rosto. Os órgãos femininos vêm de uma doadora de 59 anos: útero e ovários menores que os de uma mulher jovem.
- O útero e os anexos do lado esquerdo se sobrepõem ao cólon sigmoide do corpo-base; a sobreposição foi vista em capturas, não medida.
- Sem vulva, sem o canal da vagina, sem artérias e veias ovarianas e uterinas. O fechamento da pele genital tem um pequeno entalhe embaixo.
- Mamilo e aréola têm a cor da pele (são do mesmo tecido no modelo).
- Nomes e fichas novos não foram revisados por profissional de saúde.
- Tempo de detecção do mouse no benchmark: 8 a 14 ms nas rodadas desta entrega (limite 16; rodadas anteriores, 5 a 6 ms). O giro voltou ao valor anterior. Não isolei a causa: havia outra página 3D aberta no painel durante as medições, e com duas abertas o tempo passou de 48 ms.

### Resposta do dono (2026-11-20)
- Sobre a falta de vulva e do canal da vagina na fonte e o fechamento liso da pele genital: "Se não tem feminino tudo bem, então deixe assim". Fica como está.
- As outras escolhas minhas foram apresentadas na mesma mensagem e não receberam objeção: corpo padrão masculino; texto da nota do corpo feminino; os nomes "Vagina (parte de cima)" e "Região da vulva"; a espessura das mamas em 60%; a janela de corte no foco. Seguem valendo; nenhuma foi confirmada item a item.

- Testes: 208 de lógica/pipeline, 73 de navegador (7 novos do corpo, 1 novo de travada na entrada em foco), benchmark nas duas resoluções, build. Capturas em `docs/visual/plano8-*.png`.
- O teste de travada usa um limite folgado (400 ms): pega a travada grande (1,3 s), não a pequena de 152 ms, que foi conferida por medição.
- `npm run assets` completo agora também baixa os 7 arquivos da HRA; nesta entrega ele só rodou com `--skip-fetch` (os arquivos já estavam baixados e conferidos pela soma).

### Atalhos de navegação (2026-11-20, depois do primeiro teste do dono)

**O que o dono encontrou:** clicou na bexiga e não havia como chegar ao sistema urinário; eu tinha indicado esse caminho sem que ele existisse. O painel só descia (subpartes), nunca subia.

- **Linha "Faz parte de: …" no painel de detalhes**, logo abaixo do nome: abre o que está um nível acima na hierarquia (Bexiga → Sistema urinário). Quando o item de cima é outra peça e não um grupo (o tronco de um vaso ou nervo, o osso de uma área de fixação), o rótulo é "Ligado a", porque "faz parte de" seria falso. Segue o corpo escolhido; no topo da hierarquia a linha não aparece.
- **Botão "Ver útero, ovários e tubas"** abaixo da nota do corpo feminino: entra no sistema genital feminino, o que abre a janela de corte. Sem ele não havia como chegar a esses órgãos pelo mouse, porque ficam atrás do intestino e a janela só abre depois de entrar na parte.
- Testes: 208 de lógica/pipeline, 75 de navegador (2 novos).

## Abertura cósmica (2026-11-20) — pedido do dono

Abertura do site: uma sequência de cerca de 70 s em partículas de luz, da nuvem de gás ao corpo humano, com contador de anos e uma frase por ato; no fim um clarão entrega o atlas. Design: `docs/superpowers/specs/2026-11-20-abertura-cosmica-design.md` (a seção 13 lista o que mudou na construção). Plano: `docs/superpowers/plans/2026-11-20-abertura-cosmica.md`. Medições: `docs/abertura/MEDICOES.md`. Código em `src/intro/`.

### Como funciona
- **Primeira visita:** sequência completa. **Quem volta** (registro `atlas.abertura = vista` no navegador) ou pede menos movimento ao sistema: só o trecho final, de cerca de 4 s. **"Pular"** leva a esse mesmo trecho final. **"Rever a abertura"**, no rodapé, toca a completa de novo.
- **Desligada** (`?semabertura`, ou `atlas.abertura = desligada`, usado pelos testes): nada da abertura é baixado e o atlas liga como antes. `?abertura` força a completa.
- **Pré-tela:** um ponto pulsando enquanto o atlas baixa, monta as peças e prepara os materiais (medido: 5,5 s com o cache vazio). Depois o atlas fica parado (`setRendering(false)`) enquanto a animação toca, e volta a desenhar atrás do clarão. Teto de espera: 8 s.
- **Se algo falha** (um arquivo da abertura, o desenhista, o atlas): a abertura sai da frente e o atlas aparece. Ninguém fica preso.
- **Som:** botão "Ativar som" durante a sequência completa. Só aparece se existir `public/intro/musica.mp3`; a música só é baixada por quem liga o som.
- **A figura humana do final** é sorteada sobre a pele do corpo que o atlas vai mostrar (masculino ou feminino) e termina na vista inicial do atlas, que agora mora em `src/engine/home-view.ts`.

### Regras que ficam valendo
- **Todas as cores da abertura em `src/intro/palette.ts`**; um teste impede cor escrita em outro arquivo dela.
- **A abertura não usa os materiais do atlas.** A mistura aditiva das partículas vive só no desenhista da abertura (`src/intro/particles.ts`); a regra "nada de mistura aditiva nos materiais do atlas" continua valendo.
- **Ganchos novos do motor:** `whenLoaded()`, `warmUp()`, `setRendering(on)`/`rendering` e `snapHome()` (sai do foco e põe a câmera na vista inicial sem animação; `resetView()` continua sendo o voo animado do "Recentrar").
- **Os testes de navegador começam com a abertura desligada** (`playwright.config.ts`). Teste que simula primeira visita precisa dizer o que há guardado; ver `tests/e2e/intro-atlas.spec.ts` e `aviso.spec.ts`.
- **Depois de gerar os modelos de novo (`npm run assets`), rodar `npm run intro`**: a figura humana da abertura é derivada da pele do atlas. Os arquivos de `public/intro/` não são versionados.
- A porta do servidor nos testes e nas ferramentas de `tools/intro/` vem de `ATLAS_PORT` (padrão 5173). A página de desenvolvimento da abertura continua em `/src/intro/dev/` (parâmetros no topo de `src/intro/dev/main.ts`).

### Medido (Edge, WebGPU, máquina do dono)
- 2560 × 1440: 600 mil partículas do começo ao fim; 100% dos quadros da animação em até 16,7 ms; entrega sem engasgo (pior quadro 29 ms). 3840 × 2160: 300 mil partículas, 99,8%.
- Um único quadro acima de 50 ms (58 ms), no instante zero, ainda coberto pela pré-tela.
- Download da abertura: figuras 548 kB; figura humana 1,5 MB (quem volta baixa só ela); música 1,8 MB, só para quem liga o som.

### Decisões do dono
- Visual aprovado depois de ver no computador ("ficou muito bom no PC"); cor das figuras: azul.
- Pré-tela de cerca de 5 s aceita, inclusive para quem volta.
- A bolha de filamentos no lugar da casca ondulada da explosão ("ficou melhor, pode apagar o antigo").
- Botão "Ativar som"; música gerada por ele no Gemini ("The Clockwork Horizon"). Encaixe final e licença: "no final voltamos à música".

### Decisões minhas, não confirmadas item a item
- Abertura antes do aviso geral na primeira visita de todas; o aviso aparece quando o atlas é entregue.
- "Rever a abertura" no rodapé, não no painel (no painel estourava a altura em 1024 × 768).
- Silhueta final do corpo escolhido; "Pular" toca a versão curta; texto ao lado da figura humana; versão curta para quem pede menos movimento.
- Recorte da música: de 3,7 s a 77,7 s da faixa, para a subida dela cair na explosão (20 s).

### Limites conhecidos
- **Conexão lenta:** passado o teto de 8 s, a animação começa com o atlas ainda carregando e pode travar. Pendência para antes de publicar.
- **Datas e simplificações:** as datas vêm de resumos de busca (design §11) e a sequência é uma encenação; os créditos do site dizem isso. Conferir página por página antes de publicar.
- **Licenças** das cinco imagens (ChatGPT) e da música (Gemini) para uso em site público: não conferidas; ver `docs/ASSETS_LICENSES.md`. A música está fora do repositório.
- Não testado: celular e toque, placas de vídeo fracas, a reserva WebGL2 dentro do atlas (só na página de desenvolvimento), versão de produção.
- Vídeo com som não pôde ser gravado (a ferramenta captura só imagem); a música foi avaliada só pela curva de volume, não ouvida por mim.

- Testes: 23 de lógica da abertura (230 no total), 15 de navegador da abertura isolada e 13 da abertura dentro do atlas. Capturas em `docs/abertura/capturas/`.

### Tema padrão: escuro (2026-11-20, pedido do dono)

- Depois de ver a abertura entregar o atlas no tema escuro, o dono pediu: "deixa por padrão tema escuro […] eu achei até melhor, mesmo com a transição do clarão". Isso inverte a decisão do Plano 3 (claro como padrão).
- `DEFAULT_THEME` passa a ser `escuro`. Quem já escolheu um tema continua com o seu (registro `atlas.tema`); `?tema=claro` e o botão do painel continuam valendo.
- Os testes de navegador começam com `atlas.tema = claro` guardado (`playwright.config.ts`), porque quase todos foram escritos sobre o tema claro; o teste do tema padrão apaga esse registro.

### Música da abertura (2026-11-20, decisão do dono)

- A trilha passa a ser "Mountains Form in Fire", gerada pelo dono no Gemini depois de pedir os ajustes que eu tinha apontado na primeira faixa ("The Clockwork Horizon", que sai). Veredito dele, ouvindo na abertura: "eu gostei, pode deixar essa nova". Sobre a licença, ele informou que o Gemini disse que a música pode ser usada em site.
- A faixa original fica em `arte/abertura/mountains-form-in-fire.mp3`; `npm run intro` recorta o trecho de 100,25 s a 172,5 s para `public/intro/musica.mp3`. O ápice e o acorde final da faixa estão a 48 s um do outro, o mesmo intervalo entre a explosão (20 s) e o clarão (68 s).
- O volume acompanha a cena (`trackGain` em `src/intro/soundtrack.ts`): entra do silêncio em 3 s, fica pela metade até os 16 s e sobe até a explosão. A música termina sozinha durante a entrega; não há mais corte no clarão.
- Medido no site: a música fica de 0,05 a 0,3 s atrás da animação, dentro da tolerância de 0,35 s. Eu não ouço: o encaixe foi julgado por mim pela curva de volume e pelo dono de ouvido.

### Confirmado pelo dono (2026-11-20)

- **Ordem na primeira visita:** a abertura toca antes do aviso "Antes de explorar"; o aviso aparece quando o atlas é entregue ("sim, abertura toca antes de explorar").
- **"Pular"** vai para o trecho final, igual a quem entra pela segunda vez ("pular pula pro trecho final como se estivesse entrando pela segunda vez").
