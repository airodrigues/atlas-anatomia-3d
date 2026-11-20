# Abertura cósmica — Plano de Implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:executing-plans`, tarefa por tarefa, **na sessão principal e sem subagentes** (restrição do dono; não usar `subagent-driven-development`). As etapas usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** uma abertura cinematográfica contínua de cerca de 70 s (nuvem → estrela → explosão → Sol e Terra → escada da vida → amanhecer) que termina dentro do atlas, com contador de anos, frases por ato, versão curta para quem volta e sem engasgos.

**Arquitetura:** a abertura vive em `src/intro/`, desenha em uma tela própria por cima do atlas, com desenhista próprio (Three.js WebGPU, reserva WebGL2). Cada partícula tem um destino em cada forma; a placa de vídeo mistura os destinos conforme um relógio, então qualquer instante pode ser desenhado diretamente. O atlas liga escondido, é aquecido num momento que disfarça e aparece atrás do clarão final.

**Tecnologias:** Three.js 0.187 (`three/webgpu`, `three/tsl`), Svelte 5, Vite 8, TypeScript estrito, Vitest, Playwright no Edge instalado.

**Design:** `docs/superpowers/specs/2026-11-20-abertura-cosmica-design.md`. Ler §6 (roteiro), §7 (arquitetura) e §12 (o que o teste de aparência mostrou) antes de começar. O teste descartável está em `spike/abertura/`; os números dele são portados à mão, **nunca importados**.

## Restrições globais

- Sem subagentes. Tudo em português do Brasil (código comentado, textos, documentos).
- **Todo o trabalho acontece numa área de trabalho separada do git** (`git worktree`), em `D:\IA\projetos\Medicine-abertura`, no ramo `abertura` (Tarefa 0). Os dois chats dividem a mesma pasta do atlas: sem isso, cada teste vermelho e cada arquivo pela metade da abertura apareceria como falha no `npm test` e no `npm run check` do outro chat, e um commit de lá poderia levar arquivos daqui (já aconteceu com o documento de design, no commit `6fd4f33`).
- **Fase 1 não toca em nenhum arquivo existente do projeto.** Só cria arquivos em `src/intro/`, `tools/intro/`, `tests/engine/intro/`, `tests/e2e/intro*.spec.ts`, `docs/abertura/`, `public/intro/` e `playwright.intro.config.ts`.
- Na área separada, o servidor de desenvolvimento usa a **porta 5175**. Os testes de navegador da abertura rodam com `npx playwright test -c playwright.intro.config.ts`, que aponta para essa porta; `playwright.config.ts` (porta 5173) só é usado na fase 2.
- O ramo `abertura` só entra no ramo principal no fim, com o "pode" do dono (Tarefa 13).
- **Fase 2 só começa com o "pode" explícito do dono**, porque edita `src/App.svelte`, `src/engine/engine.ts`, `playwright.config.ts`, `package.json` e `.gitignore`, que o outro chat também edita. Ela continua na área separada, depois de trazer para o ramo o estado mais recente do atlas.
- Commits: `git add` **por caminho**, nunca `git add -A` nem `git add .`. Conferir `git status --short` antes de cada commit.
- Testes com WebGPU rodam no Edge instalado (`channel: 'msedge'`), como já está em `playwright.config.ts`.
- A reserva WebGL2 (`?webgl`) tem de funcionar.
- Todas as cores em `src/intro/palette.ts`. Nenhuma cor escrita em outro arquivo da abertura.
- Regras do motor do atlas em `docs/DECISIONS.md` continuam valendo; em especial, nada de mistura aditiva em materiais do atlas.
- Qualidade máxima: 600 mil partículas; superamostragem até 1,5× com teto de 6 milhões de pixels.
- Meta de fluidez na máquina do dono (Edge, WebGPU, 2560 × 1440), depois da pré-tela: 95% dos quadros em até 16,7 ms e nenhum acima de 50 ms.
- Orçamento de download da abertura: imagens das figuras ≤ 1,5 MB no total; figura humana ≤ 2 MB; quem volta baixa só a figura humana.
- Textos fixos (frases, rótulos, datas): os de §6.1 e §6.2 do design, sem alteração.
- Chave do armazenamento local: `atlas.abertura`, com os valores `vista` e `desligada`.

## Foco de revisão

Situações que o design não descreve e que vão acontecer com quem usa. Cada uma tem um teste na tarefa indicada.

1. **"Rever a abertura" com o atlas focado numa parte ou com a câmera girada.** A figura humana pousa na vista inicial; o atlas tem de voltar à vista inicial antes da entrega. (Tarefa 12)
2. **A aba fica escondida no meio da abertura.** Ao voltar, a animação continua de onde parou, sem saltar para o fim. (Tarefa 9)
3. **Um arquivo da abertura falha ao carregar.** A abertura desiste e o atlas aparece; ninguém fica preso na pré-tela. (Tarefa 9)
4. **"Pular" apertado duas vezes, ou durante o clarão.** Uma única entrega, sem recomeçar o clarão. (Tarefa 9)
5. **A janela muda de tamanho no meio da sequência.** A tela acompanha, e a figura humana continua pousando sobre o corpo do atlas. (Tarefas 6 e 12)

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/intro/timeline.ts` | Atos, tempos, âncoras de data; instante → quadro lógico. Puro. |
| `src/intro/counter-format.ts` | Anos → texto do contador. Puro. |
| `src/intro/intro-state.ts` | Decide o modo (completa, curta, desligada) e grava o lembrete. |
| `src/intro/random.ts` | Gerador com semente. Puro. |
| `src/intro/sampling.ts` | Imagem em tons de cinza → nuvem de pontos; ampliação de pontos. Puro. |
| `src/intro/shapes-procedural.ts` | Nuvem, estrela, remanescente, disco, Terra, poeira. Puro. |
| `src/intro/shapes.worker.ts` | Gera e converte as formas fora do fio principal. |
| `src/intro/shape-store.ts` | Pede formas ao worker, guarda em memória, baixa só o que o modo precisa. |
| `src/intro/palette.ts` | Todas as cores. |
| `src/intro/looks.ts` | Parâmetros de aparência por ato (tamanhos, forças, redemoinho). Puro. |
| `src/intro/particles.ts` | Desenhista, material das partículas, troca de formas, qualidade adaptável. |
| `src/intro/Intro.svelte` | Pré-tela, textos, "Pular", condução da sequência e entrega. |
| `src/intro/dev/index.html`, `src/intro/dev/main.ts` | Página de desenvolvimento da fase 1 (servida em `/src/intro/dev/`). |
| `tools/intro/build.ts` | Gera `public/intro/`: imagens reduzidas em tons de cinza e a figura humana quantizada. |
| `tools/intro/png.ts` | Ler e gravar PNG de 8 bits sem dependência nova. |
| `tests/engine/intro/*.test.ts` | Testes de lógica (o Vitest já inclui `tests/engine/**`). |
| `tests/e2e/intro.spec.ts` | Testes de navegador da abertura isolada (fase 1). |
| `tests/e2e/intro-atlas.spec.ts` | Testes de navegador da abertura dentro do atlas (fase 2). |
| `docs/abertura/MEDICOES.md` | Medições da fase 1 (na fase 2 o resumo vai para `docs/DECISIONS.md`). |

---

# Fase 1 — isolada

### Tarefa 0: Área de trabalho separada

**Arquivos:**
- Criar: a área `D:\IA\projetos\Medicine-abertura` (ramo `abertura`), `playwright.intro.config.ts`
- Mover para o ramo: `arte/abertura/` e este plano, que hoje estão sem versão na pasta do atlas

**Interfaces:**
- Produz: a pasta onde todas as outras tarefas rodam; o comando de teste de navegador da fase 1; `ATLAS_DIR`, o caminho da pasta do atlas (`D:/IA/projetos/Medicine`), de onde a Tarefa 5 lê a pele.

- [ ] **Etapa 1: Criar a área.** Na pasta do atlas: `git worktree add ../Medicine-abertura -b abertura`. Esperado: pasta nova no último commit do ramo principal.
- [ ] **Etapa 2: Dependências.** Na área nova: `npm ci`. Esperado: termina sem erro.
- [ ] **Etapa 3: Trazer o que está sem versão.** Copiar `arte/abertura/` (as cinco imagens e `BRIEFING.md`) e `docs/superpowers/plans/2026-11-20-abertura-cosmica.md` da pasta do atlas para a área nova, e copiar por cima `docs/superpowers/specs/2026-11-20-abertura-cosmica-design.md` (a pasta do atlas tem a versão com o §12, ainda sem commit). Depois, na pasta do atlas: apagar a cópia sem versão de `arte/` e do plano, e desfazer a edição local do design (`git checkout -- docs/superpowers/specs/2026-11-20-abertura-cosmica-design.md`), para a junção final não esbarrar nelas. Avisar o dono antes de apagar.
- [ ] **Etapa 4: `playwright.intro.config.ts`** na área nova: igual a `playwright.config.ts`, com `baseURL` e `webServer` na porta 5175 e um único projeto `e2e` com `testMatch: /intro.*[.]spec[.]ts/`.
- [ ] **Etapa 5: Conferir o isolamento.** Na área nova: `npm run check` e `npm test`. Esperado: o mesmo resultado da pasta do atlas no mesmo commit. `npx vite --port 5175 --strictPort` sobe sem conflito com a porta 5173.
- [ ] **Etapa 6: Commit (na área nova).**

```bash
git add arte/abertura docs/superpowers/plans/2026-11-20-abertura-cosmica.md docs/superpowers/specs/2026-11-20-abertura-cosmica-design.md playwright.intro.config.ts
git commit -m "chore(abertura): área de trabalho, imagens das figuras, plano e design atualizado"
```

### Tarefa 1: Provas técnicas do que o teste de aparência não provou

Mede, com o código descartável, as quatro dúvidas de §12.4 do design. Nenhum código do produto é escrito aqui. O teste descartável (`spike/abertura/`) continua na pasta do atlas, fora do git, com o servidor dele na porta 5174; só o arquivo de medições é escrito na área nova.

**Arquivos:**
- Criar: `docs/abertura/MEDICOES.md`
- Modificar (descartável): `spike/abertura/main.ts`, `spike/abertura/medir.cjs`

**Interfaces:**
- Produz: quatro decisões registradas em `docs/abertura/MEDICOES.md`, usadas pelas tarefas 5, 6 e 11:
  - `TROCA`: `par` (dois buffers, troca enquanto a forma está parada) ou `textura` (todas as formas numa textura).
  - `DOIS_DESENHISTAS`: `ok` ou `aquecer-cedo` (toda a preparação do atlas na pré-tela e no ato 1).
  - `WEBGL2`: `ok` ou a lista do que falhou.
  - Linha de base de `npm run check` e `npm test`.

- [ ] **Etapa 1: Linha de base.** Rodar `npm run check` e `npm test`. Anotar o resultado em `docs/abertura/MEDICOES.md`. Esperado: ambos passam; se algo já falha sem a abertura, anotar e seguir.
- [ ] **Etapa 2: WebGL2.** Com o servidor do teste no ar na porta 5174 (entrada `abertura-teste` de `.claude/launch.json`), rodar `node spike/abertura/captura.cjs "http://localhost:5174/spike/abertura/?webgl&cena=b&t=7&pausa&ui=0" spike/abertura/dados/webgl-b.png` e o mesmo para `cena=a&t=12.5` e `cena=c&t=4.5`. Esperado: a saída diz `"backend":"webgl2"` e as três imagens mostram a figura. Anotar média e pior quadro tocando (`medir.cjs` com `?webgl`).
- [ ] **Etapa 3: Custo da troca de forma.** Em `spike/abertura/main.ts`, acrescentar ao gancho `window.__spike` a função `trocar(): number`, que copia uma forma de 600 mil pontos para `attrA`, marca `needsUpdate` e devolve o tempo do quadro seguinte em ms. Em `medir.cjs`, chamar `trocar()` 20 vezes durante o trecho (b) parado na figura e registrar média e pior. Critério: pior quadro ≤ 25 ms → `TROCA = par`; senão `TROCA = textura`.
- [ ] **Etapa 4: Dois desenhistas.** Criar `spike/abertura/com-atlas.html`: um `<iframe src="http://localhost:5173/">` em tela cheia por baixo e o teste por cima (`cena=a`, depois `cena=b`). Medir média e pior quadro do teste durante os primeiros 20 s, que é quando o atlas carrega e compila. Critério: nenhum quadro acima de 50 ms depois dos 2 s iniciais → `DOIS_DESENHISTAS = ok`; senão `aquecer-cedo`.
- [ ] **Etapa 5: Registrar.** Escrever as quatro decisões e os números em `docs/abertura/MEDICOES.md`.
- [ ] **Etapa 6: Commit.**

```bash
git add docs/abertura/MEDICOES.md
git commit -m "docs(abertura): medições das provas técnicas (WebGL2, troca de forma, dois desenhistas)"
```

### Tarefa 2: Linha do tempo e contador

**Arquivos:**
- Criar: `src/intro/timeline.ts`, `src/intro/counter-format.ts`
- Teste: `tests/engine/intro/timeline.test.ts`, `tests/engine/intro/counter-format.test.ts`

**Interfaces:**
- Produz:

```ts
// counter-format.ts
export function formatYearsAgo(years: number): string;

// timeline.ts
export type ActId = 'nuvem' | 'estrela' | 'explosao' | 'sol-terra' | 'vida' | 'amanhecer';
export type ShapeId = 'nuvem' | 'estrela' | 'remanescente' | 'disco' | 'terra' | 'celula' | 'peixe' | 'tetrapode' | 'mamifero' | 'ancestral' | 'humano' | 'poeira-humano';
export interface Segment { from: ShapeId; to: ShapeId; start: number; end: number } // transição; depois dela a forma `to` fica parada
export interface Frame {
  act: ActId;
  /** Progresso dentro do ato, 0–1. */
  local: number;
  /** Formas do trecho atual e progresso da transição, 0–1 (1 = forma `to` parada). */
  from: ShapeId;
  to: ShapeId;
  mix: number;
  yearsAgo: number;
  counter: string;   // "há 13,5 bilhões de anos" … "Hoje"
  counter2: string;  // segunda linha: idade da estrela no ato 2, rótulo da forma no ato 5, senão ''
  caption: string;   // frase do ato
  /** 0–1: força do clarão final. */
  flash: number;
}
export const DURATION = 71;
export const FLASH_START = 68;      // início do clarão
export const HANDOFF = 69.4;        // instante em que o atlas assume por trás do clarão
export const SEGMENTS: readonly Segment[];
export function frameAt(t: number): Frame;
/** Versão curta (quem volta, "Pular", menos movimento): poeira → humano em 1,6 s, espera, clarão de 1,4 s. `flashAt` = instante em que o clarão começa (quando o atlas avisa que está pronto). */
export const SHORT_FORM = 1.6;
export function shortFrameAt(t: number, flashAt: number | null): Frame;
```

- Os atos são intervalos `[início, fim)`; só o último inclui o fim.
- Transições antes da vida: nuvem → estrela em 6–10,5 s; estrela → remanescente em 20–24 s; remanescente → disco em 30–34 s; disco → terra em 37–41 s. O clarão sobe de 0 a 1 entre 68 e 69,4 s.
- Valores fixos do design: atos em 0–10 (nuvem), 10–20 (estrela), 20–32 (explosão), 32–44 (Sol e Terra), 44–66 (vida), 66–71 (amanhecer). Formas da vida começam a se formar em 44 (célula), 47,6 (peixe), 51,2 (tetrápode), 54,8 (mamífero), 58,4 (ancestral) e 62 (humano); cada transição dura 1,6 s.
- Âncoras do contador (anos atrás): 0 s → 13,8e9; 10 s → 13,5e9; 20 s → 13,49e9; 32 s → 4,6e9; 44 s → 3,5e9; 45,6 s → 3,5e9; 49,2 s → 520e6; 52,8 s → 375e6; 56,4 s → 210e6; 60 s → 7e6; 63,6 s → 300e3; 68 s → 0. Entre âncoras, interpolação no logaritmo dos anos; no último trecho, linear.

- [ ] **Etapa 1: Escrever os testes que falham**

```ts
// tests/engine/intro/counter-format.test.ts
import { expect, test } from 'vitest';
import { formatYearsAgo } from '../../../src/intro/counter-format.ts';

test('formata bilhões, milhões, milhares e hoje', () => {
  expect(formatYearsAgo(13.8e9)).toBe('há 13,8 bilhões de anos');
  expect(formatYearsAgo(13.5e9)).toBe('há 13,5 bilhões de anos');
  expect(formatYearsAgo(1.04e9)).toBe('há 1,0 bilhão de anos');
  expect(formatYearsAgo(520e6)).toBe('há 520 milhões de anos');
  expect(formatYearsAgo(523e6)).toBe('há 525 milhões de anos'); // acima de 100 milhões: múltiplos de 5
  expect(formatYearsAgo(7e6)).toBe('há 7 milhões de anos');
  expect(formatYearsAgo(1.2e6)).toBe('há 1 milhão de anos');
  expect(formatYearsAgo(300e3)).toBe('há 300 mil anos');
  expect(formatYearsAgo(304e3)).toBe('há 300 mil anos'); // acima de 100 mil: múltiplos de 10
  expect(formatYearsAgo(12e3)).toBe('há 12 mil anos');
  expect(formatYearsAgo(999_600)).toBe('há 1 milhão de anos');      // nunca "1000 mil"
  expect(formatYearsAgo(999.96e6)).toBe('há 1,0 bilhão de anos');   // nunca "1000 milhões"
  expect(formatYearsAgo(999)).toBe('Hoje');
  expect(formatYearsAgo(0)).toBe('Hoje');
});
```

```ts
// tests/engine/intro/timeline.test.ts
import { expect, test } from 'vitest';
import { DURATION, FLASH_START, SEGMENTS, frameAt, shortFrameAt, SHORT_FORM } from '../../../src/intro/timeline.ts';

test('cada instante cai no ato certo, com a frase do design', () => {
  expect(frameAt(0).act).toBe('nuvem');
  expect(frameAt(5).caption).toBe('No início, havia apenas nuvens de gás.');
  expect(frameAt(15).caption).toBe('Nasce uma estrela gigante. Dentro dela se formam carbono, oxigênio e ferro.');
  expect(frameAt(25).caption).toBe('Ela explode e espalha esses elementos pelo espaço.');
  expect(frameAt(40).caption).toBe('Dessa poeira nascem o Sol e a Terra.');
  expect(frameAt(50).caption).toBe('A vida começa no mar e se transforma.');
  expect(frameAt(67).caption).toBe('Somos feitos de poeira de estrelas.');
  expect(frameAt(DURATION).act).toBe('amanhecer');
});

test('o contador bate nas datas do design e nunca volta no tempo', () => {
  expect(frameAt(0).counter).toBe('há 13,8 bilhões de anos');
  expect(frameAt(10).counter).toBe('há 13,5 bilhões de anos');
  expect(frameAt(32).counter).toBe('há 4,6 bilhões de anos');
  expect(frameAt(45).counter).toBe('há 3,5 bilhões de anos'); // parado enquanto a célula se forma (44–45,6 s)
  expect(frameAt(49.2).counter).toBe('há 520 milhões de anos');
  expect(frameAt(52.8).counter).toBe('há 375 milhões de anos');
  expect(frameAt(56.4).counter).toBe('há 210 milhões de anos');
  expect(frameAt(60).counter).toBe('há 7 milhões de anos');
  expect(frameAt(63.6).counter).toBe('há 300 mil anos');
  expect(frameAt(FLASH_START).counter).toBe('Hoje');
  let anterior = Infinity;
  for (let t = 0; t <= DURATION; t += 0.1) {
    const y = frameAt(t).yearsAgo;
    expect(y).toBeLessThanOrEqual(anterior);
    anterior = y;
  }
});

test('segunda linha: idade da estrela no ato 2 e rótulo da forma no ato 5', () => {
  expect(frameAt(10).counter2).toBe('idade da estrela: 0,0 milhões de anos');
  expect(frameAt(19.99).counter2).toBe('idade da estrela: 10,0 milhões de anos');
  expect(frameAt(20).counter2).toBe(''); // em 20 s já é o ato da explosão
  expect(frameAt(46).counter2).toBe('Primeiras células');
  expect(frameAt(50).counter2).toBe('Peixes');
  expect(frameAt(53).counter2).toBe('Os primeiros a andar em terra');
  expect(frameAt(57).counter2).toBe('Mamíferos');
  expect(frameAt(61).counter2).toBe('Ancestrais que andam em pé');
  expect(frameAt(64).counter2).toBe('Homo sapiens');
  expect(frameAt(5).counter2).toBe('');
});

test('as transições encadeiam as onze formas sem buraco nem sobreposição', () => {
  expect(SEGMENTS.map((s) => s.to)).toEqual(['estrela', 'remanescente', 'disco', 'terra', 'celula', 'peixe', 'tetrapode', 'mamifero', 'ancestral', 'humano']);
  expect(SEGMENTS[0]!.from).toBe('nuvem');
  for (let i = 1; i < SEGMENTS.length; i++) {
    expect(SEGMENTS[i]!.from).toBe(SEGMENTS[i - 1]!.to);
    expect(SEGMENTS[i]!.start).toBeGreaterThanOrEqual(SEGMENTS[i - 1]!.end);
  }
  const f = frameAt(48.4); // meio da transição célula → peixe
  expect([f.from, f.to]).toEqual(['celula', 'peixe']);
  expect(f.mix).toBeGreaterThan(0);
  expect(f.mix).toBeLessThan(1);
  expect(frameAt(50).mix).toBe(1);
});

test('clarão só no fim; versão curta espera o atlas', () => {
  expect(frameAt(67.9).flash).toBe(0);
  expect(frameAt(68.7).flash).toBeGreaterThan(0);
  expect(shortFrameAt(SHORT_FORM, null).mix).toBe(1);
  expect(shortFrameAt(30, null).flash).toBe(0);          // atlas ainda não pronto: só respira
  expect(shortFrameAt(30.7, 30).flash).toBeGreaterThan(0);
  expect(shortFrameAt(0.5, null).counter).toBe('Hoje');
  expect([shortFrameAt(0.5, null).from, shortFrameAt(0.5, null).to]).toEqual(['poeira-humano', 'humano']);
});
```

- [ ] **Etapa 2: Rodar e ver falhar.** `npx vitest run tests/engine/intro` → falha com módulo não encontrado.
- [ ] **Etapa 3: Implementar `counter-format.ts` e `timeline.ts`** com as assinaturas e os valores acima. Regras de arredondamento do contador: bilhões com uma casa decimal; milhões inteiros abaixo de 100 e múltiplos de 5 acima; milhares inteiros abaixo de 100 e múltiplos de 10 acima; abaixo de 1000 anos, "Hoje". Singular quando o número exibido é 1 ("1,0 bilhão", "1 milhão").
- [ ] **Etapa 4: Rodar e ver passar.** `npx vitest run tests/engine/intro` → todos passam. `npm run check` → sem erros novos.
- [ ] **Etapa 5: Commit.**

```bash
git add src/intro/timeline.ts src/intro/counter-format.ts tests/engine/intro
git commit -m "feat(abertura): linha do tempo e contador de anos"
```

### Tarefa 3: Modo da abertura

**Arquivos:**
- Criar: `src/intro/intro-state.ts`
- Teste: `tests/engine/intro/intro-state.test.ts`

**Interfaces:**
- Produz:

```ts
export type IntroMode = 'completa' | 'curta' | 'desligada';
export const INTRO_STORAGE_KEY = 'atlas.abertura';
export function resolveIntroMode(search: string, stored: string | null, reducedMotion: boolean): IntroMode;
/** Grava 'vista'. Não sobrescreve 'desligada'. Sem armazenamento disponível, não faz nada. */
export function markSeen(storage?: Pick<Storage, 'getItem' | 'setItem'>): void;
```

- [ ] **Etapa 1: Escrever o teste que falha**

```ts
import { expect, test } from 'vitest';
import { markSeen, resolveIntroMode } from '../../../src/intro/intro-state.ts';

test('ordem de precedência do modo', () => {
  expect(resolveIntroMode('', null, false)).toBe('completa');
  expect(resolveIntroMode('', 'vista', false)).toBe('curta');
  expect(resolveIntroMode('', null, true)).toBe('curta');
  expect(resolveIntroMode('', 'desligada', false)).toBe('desligada');
  expect(resolveIntroMode('?abertura', 'vista', true)).toBe('completa');
  expect(resolveIntroMode('?abertura', 'desligada', false)).toBe('completa'); // os testes da abertura passam por cima do desligamento compartilhado
  expect(resolveIntroMode('?semabertura&abertura', null, false)).toBe('desligada');
  expect(resolveIntroMode('?webgl', 'lixo', false)).toBe('completa');
});

test('o lembrete não apaga o desligamento', () => {
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  markSeen(storage);
  expect(mem.get('atlas.abertura')).toBe('vista');
  mem.set('atlas.abertura', 'desligada');
  markSeen(storage);
  expect(mem.get('atlas.abertura')).toBe('desligada');
});
```

- [ ] **Etapa 2: Rodar e ver falhar.** `npx vitest run tests/engine/intro/intro-state.test.ts`
- [ ] **Etapa 3: Implementar.** Precedência: `?semabertura` → `desligada`; `?abertura` → `completa`; guardado `desligada` → `desligada`; menos movimento → `curta`; guardado `vista` → `curta`; senão `completa`.
- [ ] **Etapa 4: Rodar e ver passar.**
- [ ] **Etapa 5: Commit.** `git add src/intro/intro-state.ts tests/engine/intro/intro-state.test.ts` · `git commit -m "feat(abertura): modo completa, curta ou desligada"`

### Tarefa 4: Conversão de imagem em pontos e formas por código

**Arquivos:**
- Criar: `src/intro/random.ts`, `src/intro/sampling.ts`, `src/intro/shapes-procedural.ts`
- Teste: `tests/engine/intro/sampling.test.ts`, `tests/engine/intro/shapes-procedural.test.ts`

**Interfaces:**
- Produz (toda nuvem de pontos é um `Float32Array` com 4 números por ponto: x, y, z, brilho 0–1):

```ts
// random.ts
export function seeded(seed: number): () => number; // mesmo algoritmo de spike/abertura/bake.ts (mulberry32)

// sampling.ts
export interface SampleOpts {
  threshold: number;  // brilho que separa figura de fundo, 0–1
  gamma: number;      // > 1 reforça o contraste
  edgeBoost: number;  // reforço de pontos no contorno
  depth: number;      // espessura relativa
  size: number;       // maior dimensão da figura, em unidades de cena
}
export function sampleImage(lum: Float32Array, w: number, h: number, count: number, opts: SampleOpts, seed: number): Float32Array;
/** Repete `points` até dar `count` pontos; as repetições recebem um desvio gaussiano de `jitter` unidades. */
export function expandPoints(points: Float32Array, count: number, jitter: number, seed: number): Float32Array;
export const FIGURE_OPTS: Record<'celula' | 'peixe' | 'tetrapode' | 'mamifero' | 'ancestral', SampleOpts>;

// shapes-procedural.ts
export function nuvem(count: number, seed: number): Float32Array;
export function estrela(count: number, seed: number): Float32Array;
export function remanescente(count: number, seed: number): Float32Array; // casca irregular em expansão, com filamentos
export function disco(count: number, seed: number): Float32Array;        // disco achatado com concentração central (o Sol)
export function terra(count: number, seed: number): Float32Array;        // esfera; brilho > 0,5 = continente, ≤ 0,5 = oceano
export function poeira(cx: number, cy: number, raio: number, altura: number, count: number, seed: number): Float32Array;
```

- Valores de `FIGURE_OPTS`, portados de `spike/abertura/bake.ts`: animais `{ threshold: 0.12, gamma: 1.6, edgeBoost: 0.5, depth: 0.5, size: 2.6 }`; `ancestral` igual, com `size: 1.8`; `celula` `{ threshold: 0.06, gamma: 1.8, edgeBoost: 0.9, depth: 0.85, size: 1.7 }`.
- O algoritmo de `sampleImage` é o de `bakeImage` em `spike/abertura/bake.ts`: máscara pelo limiar, brilho esticado entre os percentis 4 e 98 da figura, distância à borda em duas passadas, sorteio na proporção de `0.06 + brilho^gamma + edgeBoost·borda`, espessura `sqrt(d·dmax)·depth`, 70% dos pontos perto da superfície.

- [ ] **Etapa 1: Escrever os testes que falham**

```ts
// tests/engine/intro/sampling.test.ts
import { expect, test } from 'vitest';
import { expandPoints, sampleImage } from '../../../src/intro/sampling.ts';

// imagem 40×20: retângulo claro (0,8) de x=10..29, y=5..14, com uma faixa mais clara (1,0) em y=9..10
const W = 40, H = 20;
const lum = new Float32Array(W * H);
for (let y = 5; y < 15; y++) for (let x = 10; x < 30; x++) lum[y * W + x] = y === 9 || y === 10 ? 1 : 0.8;
const opts = { threshold: 0.1, gamma: 1.6, edgeBoost: 0.5, depth: 0.5, size: 2 };

test('mesma semente → mesmos pontos; semente diferente → pontos diferentes', () => {
  const a = sampleImage(lum, W, H, 2000, opts, 7);
  expect(a.length).toBe(8000);
  expect(sampleImage(lum, W, H, 2000, opts, 7)).toEqual(a);
  expect(sampleImage(lum, W, H, 2000, opts, 8)).not.toEqual(a);
});

test('nenhum ponto fora da figura, e a figura fica centrada com o tamanho pedido', () => {
  const p = sampleImage(lum, W, H, 5000, opts, 7);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < p.length; i += 4) {
    minX = Math.min(minX, p[i]!); maxX = Math.max(maxX, p[i]!);
    minY = Math.min(minY, p[i + 1]!); maxY = Math.max(maxY, p[i + 1]!);
    expect(p[i + 3]!).toBeGreaterThanOrEqual(0);
    expect(p[i + 3]!).toBeLessThanOrEqual(1);
  }
  expect(maxX - minX).toBeCloseTo(2, 0);          // maior dimensão = size
  expect(maxX - minX).toBeLessThanOrEqual(2.2);
  expect(Math.abs(minX + maxX)).toBeLessThan(0.2); // centrada
  expect(maxY - minY).toBeLessThan(1.3);           // proporção 2:1 preservada
});

test('regiões mais claras recebem mais pontos', () => {
  const p = sampleImage(lum, W, H, 20000, { ...opts, edgeBoost: 0 }, 7);
  let faixa = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i + 1]!) < 0.1) faixa++; // a faixa clara fica em y≈0
  expect(faixa / 20000).toBeGreaterThan(0.28); // área da faixa = 20% da figura
});

test('imagem toda preta devolve pontos na origem em vez de quebrar', () => {
  const p = sampleImage(new Float32Array(W * H), W, H, 100, opts, 1);
  expect(p.length).toBe(400);
  expect(Array.from(p).every((v) => Number.isFinite(v))).toBe(true);
});

test('expandPoints repete com desvio pequeno e mantém os originais', () => {
  const base = new Float32Array([0, 0, 0, 1, 1, 1, 1, 0.5]);
  const e = expandPoints(base, 6, 0.01, 3);
  expect(e.length).toBe(24);
  expect(Array.from(e.slice(0, 8))).toEqual(Array.from(base));
  expect(Math.abs(e[8]! - 0)).toBeLessThan(0.1);
  expect(e[8]).not.toBe(0);
});
```

```ts
// tests/engine/intro/shapes-procedural.test.ts
import { expect, test } from 'vitest';
import { disco, estrela, nuvem, poeira, remanescente, terra } from '../../../src/intro/shapes-procedural.ts';

const raio = (p: Float32Array, i: number) => Math.hypot(p[i]!, p[i + 1]!, p[i + 2]!);

test('todas as formas têm o tamanho pedido, valores finitos e são reproduzíveis', () => {
  for (const f of [nuvem, estrela, remanescente, disco, terra]) {
    const p = f(3000, 5);
    expect(p.length).toBe(12000);
    expect(Array.from(p).every((v) => Number.isFinite(v))).toBe(true);
    expect(f(3000, 5)).toEqual(p);
  }
  expect(poeira(0, 0.87, 1.5, 0.7, 3000, 6).length).toBe(12000);
});

test('estrela: a maior parte dos pontos fica perto da casca de raio 0,72', () => {
  const p = estrela(6000, 5);
  let casca = 0;
  for (let i = 0; i < p.length; i += 4) if (raio(p, i) > 0.66 && raio(p, i) < 0.76) casca++;
  expect(casca / 6000).toBeGreaterThan(0.4);
});

test('remanescente é bem maior que a estrela; disco é achatado; terra separa continente e oceano', () => {
  const r = remanescente(6000, 5);
  let soma = 0;
  for (let i = 0; i < r.length; i += 4) soma += raio(r, i);
  expect(soma / 6000).toBeGreaterThan(1.5);
  const d = disco(6000, 5);
  let alturaMedia = 0, larguraMedia = 0;
  for (let i = 0; i < d.length; i += 4) { alturaMedia += Math.abs(d[i + 1]!); larguraMedia += Math.hypot(d[i]!, d[i + 2]!); }
  expect(alturaMedia / larguraMedia).toBeLessThan(0.15);
  const t = terra(6000, 5);
  let continente = 0;
  for (let i = 0; i < t.length; i += 4) if (t[i + 3]! > 0.5) continente++;
  expect(continente / 6000).toBeGreaterThan(0.2);
  expect(continente / 6000).toBeLessThan(0.45);
});
```

- [ ] **Etapa 2: Rodar e ver falhar.** `npx vitest run tests/engine/intro`
- [ ] **Etapa 3: Implementar os três arquivos.** `nuvem`, `estrela` e `poeira` são portados de `spike/abertura/main.ts` (com `count` e `seed` como parâmetros). `remanescente`, `disco` e `terra` são novos: escolher a construção que satisfaz os testes; os continentes da Terra vêm de ruído de baixa frequência sobre a esfera.
- [ ] **Etapa 4: Rodar e ver passar.** `npx vitest run tests/engine/intro` · `npm run check`
- [ ] **Etapa 5: Commit.** `git add src/intro/random.ts src/intro/sampling.ts src/intro/shapes-procedural.ts tests/engine/intro` · `git commit -m "feat(abertura): conversão de imagem em pontos e formas por código"`

### Tarefa 5: Arquivos leves e carregamento fora do fio principal

**Arquivos:**
- Criar: `tools/intro/png.ts`, `tools/intro/build.ts`, `src/intro/shapes.worker.ts`, `src/intro/shape-store.ts`
- Teste: `tests/engine/intro/png.test.ts`, `tests/engine/intro/build-budget.test.ts`

**Interfaces:**
- Consome: `sampleImage`, `expandPoints`, `FIGURE_OPTS`, as formas por código (Tarefa 4); `ShapeId` (Tarefa 2).
- Produz:

```ts
// tools/intro/png.ts
export function readPngLuma(path: string): { w: number; h: number; lum: Float32Array };      // PNG de 8 bits, RGB, RGBA ou cinza
export function writePngGray(path: string, w: number, h: number, lum: Float32Array): void;   // cinza de 8 bits

// tools/intro/build.ts — `npx tsx tools/intro/build.ts` gera em public/intro/:
//   celula.png, peixe.png, tetrapode.png, mamifero.png, ancestral.png: recorte na caixa da figura + 2% de margem,
//     reduzido para no máximo 1024 px no lado maior, cinza de 8 bits
//   humano.bin: Uint16 × 3 por ponto (x, y, z quantizados na caixa), 250 000 pontos sorteados da pele.
//     A pele é lida de <atlas>/public/models/skin.lod0.glb; <atlas> vem de `--atlas <pasta>` e, sem ele, é a pasta atual.
//     `public/models` não é versionado, então na área separada o comando é `npx tsx tools/intro/build.ts --atlas D:/IA/projetos/Medicine`.
//   manifest.json: { humano: { count: number, min: [x,y,z], max: [x,y,z] }, figuras: { <nome>: { w, h } } }

// src/intro/shape-store.ts
export interface ShapeStore {
  /** Devolve a forma com `count` pontos; gera ou baixa na primeira vez. Rejeita se o arquivo falhar. */
  get(id: ShapeId): Promise<Float32Array>;
  /** Começa a preparar em segundo plano, sem esperar. */
  prefetch(ids: readonly ShapeId[]): void;
  dispose(): void;
}
export function createShapeStore(count: number, baseUrl?: string): ShapeStore; // baseUrl padrão '/intro/'
```

- O worker gera as formas por código, decodifica os PNG com `createImageBitmap` + `OffscreenCanvas` e chama `sampleImage`, e expande `humano.bin` com `expandPoints(…, jitter 0.002)`. Os resultados voltam como buffers transferidos. Sem `OffscreenCanvas`, a decodificação da imagem acontece no fio principal e só o sorteio vai para o worker.
- A figura humana **não** recebe brilho pela normal (§12.2 do design): brilho = `0.45 + 0.55·aleatório²`, com semente fixa.
- `public/intro/` é gerado, não versionado. Na fase 1, acrescentar `public/intro/` a `.git/info/exclude`; a entrada em `.gitignore` e o comando `npm run intro` ficam para a fase 2.

- [ ] **Etapa 1: Escrever os testes que falham**

```ts
// tests/engine/intro/png.test.ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { readPngLuma, writePngGray } from '../../../tools/intro/png.ts';

test('grava e lê um PNG cinza sem perder os valores', () => {
  const lum = new Float32Array(12 * 7);
  for (let i = 0; i < lum.length; i++) lum[i] = (i % 256) / 255;
  const arquivo = join(mkdtempSync(join(tmpdir(), 'png-')), 'a.png');
  writePngGray(arquivo, 12, 7, lum);
  const lido = readPngLuma(arquivo);
  expect([lido.w, lido.h]).toEqual([12, 7]);
  for (let i = 0; i < lum.length; i++) expect(lido.lum[i]!).toBeCloseTo(lum[i]!, 2);
});

test('lê as imagens originais das figuras', () => {
  const p = readPngLuma('arte/abertura/2-peixe.png');
  expect([p.w, p.h]).toEqual([1536, 1024]);
  expect(Math.max(...p.lum.subarray(0, 2000))).toBeLessThan(0.05); // canto: fundo preto
});
```

```ts
// tests/engine/intro/build-budget.test.ts — roda depois de `tools/intro/build.ts`
import { existsSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';

const FIGURAS = ['celula', 'peixe', 'tetrapode', 'mamifero', 'ancestral'];
const gerado = existsSync('public/intro/manifest.json');

test.skipIf(!gerado)('os arquivos da abertura cabem no orçamento de download', () => {
  const total = FIGURAS.reduce((n, f) => n + statSync(`public/intro/${f}.png`).size, 0);
  expect(total).toBeLessThanOrEqual(1.5 * 1024 * 1024);
  expect(statSync('public/intro/humano.bin').size).toBeLessThanOrEqual(2 * 1024 * 1024);
  const m = JSON.parse(readFileSync('public/intro/manifest.json', 'utf8'));
  expect(m.humano.count).toBe(250_000);
  expect(statSync('public/intro/humano.bin').size).toBe(250_000 * 6);
  expect(m.humano.max[1] - m.humano.min[1]).toBeGreaterThan(1.6); // altura do corpo, em metros
  expect(m.humano.max[1] - m.humano.min[1]).toBeLessThan(1.8);
});
```

- [ ] **Etapa 2: Rodar e ver falhar.** `npx vitest run tests/engine/intro/png.test.ts`
- [ ] **Etapa 3: Implementar `tools/intro/png.ts`** (leitura: a de `spike/abertura/bake.ts`, mais o tipo de cor 0; gravação: cinza, filtro 0, `deflateSync`, CRC dos blocos).
- [ ] **Etapa 4: Implementar `tools/intro/build.ts`** e rodar `npx tsx tools/intro/build.ts --atlas D:/IA/projetos/Medicine`. Esperado: lista dos sete arquivos com os tamanhos, dentro do orçamento.
- [ ] **Etapa 5: Rodar os dois testes e ver passar.** `npx vitest run tests/engine/intro`
- [ ] **Etapa 6: Implementar `shapes.worker.ts` e `shape-store.ts`.** São verificados no navegador pela Tarefa 6.
- [ ] **Etapa 7: `npm run check`**, depois commit.

```bash
printf 'public/intro/\n' >> .git/info/exclude
git add tools/intro src/intro/shapes.worker.ts src/intro/shape-store.ts tests/engine/intro
git commit -m "feat(abertura): arquivos leves das figuras e carregamento em worker"
```

### Tarefa 6: Desenhista de partículas e página de desenvolvimento

**Arquivos:**
- Criar: `src/intro/palette.ts`, `src/intro/looks.ts`, `src/intro/quality.ts`, `src/intro/particles.ts`, `src/intro/dev/index.html`, `src/intro/dev/main.ts`
- Teste: `tests/engine/intro/looks.test.ts`, `tests/engine/intro/quality.test.ts`, `tests/engine/intro/palette.test.ts`, `tests/e2e/intro.spec.ts`

**Interfaces:**
- Consome: `Frame`, `SEGMENTS`, `frameAt` (Tarefa 2); `ShapeStore` (Tarefa 5); a decisão `TROCA` (Tarefa 1).
- Produz:

```ts
// palette.ts — única fonte de cores
export const PALETTE: {
  fundo: number;
  nuvem: [number, number];                 // duas cores sorteadas por partícula
  estrela: [number, number, number];       // jovem, madura, velha
  remanescente: [number, number];
  disco: [number, number];
  sol: number;
  terra: { magma: number; oceano: number; continente: number };
  vida: { poeira: [number, number]; escuro: number; forma: number; quente: number }; // azul, escolhido pelo dono
  clarao: { centro: number; borda: number };
  texto: { noEscuro: string; noClaro: string };
};

// looks.ts — puro
export interface Look {
  size: number; alpha: number; gain: number; hot: number; contrast: number; sparkle: number;
  sharpness: number; gas: number; gasSize: number; gasAlpha: number; granule: number;
  swirl: number; puff: number; stagger: number;
  noiseAmp: number; noiseTransit: number; noiseFreq: number; noiseSpeed: number; breath: number;
  colorA: number; colorA2: number; colorB: number; colorBdim: number; colorHot: number;
  glow: number; glowColor: number; glowScale: number;   // brilho central (estrela e Sol)
  camera: { position: [number, number, number]; target: [number, number, number] };
  spin: [number, number, number];                        // rotação do conjunto
  scale: number;
}
export function lookAt(frame: Frame, t: number): Look;

// quality.ts — puro
export const QUALITY_COUNTS = [600_000, 300_000, 150_000] as const;
/** Dada a quantidade atual e a média de 45 quadros, devolve a quantidade a usar (a mesma, ou um nível abaixo). */
export function nextCount(count: number, avgMs: number): number;
export function initialCount(backend: 'webgpu' | 'webgl2'): number;

// particles.ts
export interface ParticleStage {
  readonly backend: 'webgpu' | 'webgl2';
  readonly count: number;
  /** Carrega as formas do trecho, sobe para a placa e desenha um quadro. Resolve quando o quadro foi desenhado. */
  draw(frame: Frame, t: number): Promise<void>;
  /** Desenha alguns quadros fora da tela para compilar tudo. Depois disso `draw` não engasga. */
  warmUp(): Promise<void>;
  setCount(count: number): void;
  resize(): void;
  stats(): { avgMs: number; worstMs: number; frames: number };
  dispose(): void;
}
export function createParticleStage(canvas: HTMLCanvasElement, store: ShapeStore, opts: { forceWebGL?: boolean; count?: number }): Promise<ParticleStage>;
```

- Página de desenvolvimento em `/src/intro/dev/`: toca a sequência inteira com `frameAt` e expõe

```ts
window.__intro = {
  ready: boolean;
  seek(t: number): Promise<void>;       // pausa e desenha o instante t
  play(): void; pause(): void;
  info(): { backend: string; t: number; act: string; count: number; avgMs: number; worstMs: number };
};
```

- Parâmetros de consulta da página: `?webgl`, `?t=<s>`, `?pausa`, `?n=<partículas>`.
- Câmera do ato final: posição `(0, 1.0, 3.2)`, alvo `(0, 0.87, 0)`, campo de visão 35° (a vista inicial do atlas, hoje privada em `src/engine/engine.ts`; na fase 2 passa a vir de lá).
- Valores de aparência dos atos 1, 2, 5 e 6: portar de `quadroA`, `quadroB` e `quadroC` em `spike/abertura/main.ts`, já com a passada de nitidez. Material: o de `spike/abertura/main.ts` (perfil nítido, gás, grânulos, faíscas, força pelo brilho).
- Troca de formas conforme `TROCA`. Se `par`: a forma de índice par mora no buffer A e a de índice ímpar no B; quando uma transição termina, a forma seguinte é enviada ao buffer que ficou livre, com o conjunto parado. `draw` para um instante qualquer envia as duas formas do trecho se ainda não estiverem na placa.
- Superamostragem: fator `min(1.5, sqrt(6e6 / (largura·altura·dpr²)))`, nunca abaixo de 1.
- Qualidade: WebGPU começa em 600 mil, WebGL2 em 300 mil. Se a média de 45 quadros seguidos passar de 14 ms, desce um nível (no máximo uma vez a cada 3 s). Com menos partículas, a força de cada uma sobe na proporção `300000 / count` em relação aos valores portados.

- [ ] **Etapa 1: Escrever os testes que falham**

```ts
// tests/engine/intro/looks.test.ts
import { expect, test } from 'vitest';
import { lookAt } from '../../../src/intro/looks.ts';
import { frameAt } from '../../../src/intro/timeline.ts';

test('a aparência é contínua: nenhum salto de tamanho, força ou câmera entre quadros vizinhos', () => {
  let antes = lookAt(frameAt(0), 0);
  for (let t = 0.05; t <= 71; t += 0.05) {
    const agora = lookAt(frameAt(t), t);
    expect(Math.abs(agora.size - antes.size)).toBeLessThan(0.004);
    expect(Math.abs(agora.alpha - antes.alpha)).toBeLessThan(0.02);
    for (let i = 0; i < 3; i++) expect(Math.abs(agora.camera.position[i]! - antes.camera.position[i]!)).toBeLessThan(0.12);
    antes = agora;
  }
});

test('gás só no começo; o ato final usa a vista inicial do atlas', () => {
  expect(lookAt(frameAt(3), 3).gas).toBe(1);
  expect(lookAt(frameAt(50), 50).gas).toBe(0);
  const fim = lookAt(frameAt(67), 67);
  expect(fim.camera.position).toEqual([0, 1.0, 3.2]);
  expect(fim.camera.target).toEqual([0, 0.87, 0]);
});
```

```ts
// tests/engine/intro/quality.test.ts
import { expect, test } from 'vitest';
import { initialCount, nextCount } from '../../../src/intro/quality.ts';

test('desce um nível quando a média passa de 14 ms, e nunca abaixo do último', () => {
  expect(initialCount('webgpu')).toBe(600_000);
  expect(initialCount('webgl2')).toBe(300_000);
  expect(nextCount(600_000, 13.9)).toBe(600_000);
  expect(nextCount(600_000, 14.1)).toBe(300_000);
  expect(nextCount(300_000, 30)).toBe(150_000);
  expect(nextCount(150_000, 30)).toBe(150_000);
});
```

```ts
// tests/engine/intro/palette.test.ts
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('nenhuma cor escrita fora de palette.ts', () => {
  const cor = /\b0x[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{6}\b|rgba?[(]/; // seis dígitos exatos: não acusa constantes de 32 bits como a do gerador com semente
  const arquivos = readdirSync('src/intro').filter((f) => /[.](ts|svelte)$/.test(f) && f !== 'palette.ts');
  for (const f of arquivos) expect(cor.test(readFileSync('src/intro/' + f, 'utf8')), f).toBe(false);
});
```
```ts
// tests/e2e/intro.spec.ts
import { expect, test, type Page } from '@playwright/test';

const abrir = async (page: Page, consulta = '') => {
  await page.goto('/src/intro/dev/' + consulta); // baseURL de playwright.intro.config.ts: porta 5175
  await page.waitForFunction(() => (window as any).__intro?.ready, null, { timeout: 60_000 });
};
/** Fração de pixels claros (luminância > 40) num recorte central da tela. */
const claros = async (page: Page) => {
  const png = (await page.screenshot({ clip: { x: 400, y: 150, width: 800, height: 600 } })).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]! > 40) n++;
    return n / (d.length / 4);
  }, png);
};

for (const [nome, consulta] of [['WebGPU', '?pausa'], ['WebGL2', '?pausa&webgl']] as const) {
  test(`${nome}: cada ato desenha alguma coisa`, async ({ page }) => {
    await abrir(page, consulta);
    const info = await page.evaluate(() => (window as any).__intro.info());
    expect(info.backend).toBe(nome === 'WebGPU' ? 'webgpu' : 'webgl2');
    for (const t of [5, 15, 26, 40, 50, 67]) {
      await page.evaluate((x) => (window as any).__intro.seek(x), t);
      expect(await claros(page), `t=${t}`).toBeGreaterThan(0.01);
    }
  });
}

test('o mesmo instante dá sempre a mesma imagem (avançando ou voltando)', async ({ page }) => {
  await abrir(page, '?pausa');
  await page.evaluate(() => (window as any).__intro.seek(50));
  const a = await claros(page);
  await page.evaluate(() => (window as any).__intro.seek(5));
  await page.evaluate(() => (window as any).__intro.seek(50));
  expect(await claros(page)).toBeCloseTo(a, 2);
});

test('a tela acompanha a mudança de tamanho da janela', async ({ page }) => {
  await abrir(page, '?pausa&t=50');
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.evaluate(() => (window as any).__intro.seek(50));
  const { w, h, cw, ch } = await page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight };
  });
  expect([cw, ch]).toEqual([1000, 700]);
  expect(w / h).toBeCloseTo(1000 / 700, 1);
});
```

- [ ] **Etapa 2: Rodar e ver falhar.** `npx vitest run tests/engine/intro` · `npx playwright test -c playwright.intro.config.ts`
- [ ] **Etapa 3: Implementar `palette.ts`, `quality.ts`, `looks.ts` (atos 1, 2, 5 e 6 portados; atos 3 e 4 com valores provisórios que mantêm a continuidade), `particles.ts` e a página de desenvolvimento.**
- [ ] **Etapa 4: Rodar e ver passar** os dois comandos da Etapa 2, mais `npm run check`.
- [ ] **Etapa 5: Medir.** Tocar a sequência inteira a 2560 × 1440 e anotar média e pior quadro por ato em `docs/abertura/MEDICOES.md`. Esperado: dentro da meta de fluidez; se um ato estourar, baixar o preenchimento dele (menos gás, partículas menores) antes de seguir.
- [ ] **Etapa 6: Commit.** `git add src/intro/palette.ts src/intro/looks.ts src/intro/quality.ts src/intro/particles.ts src/intro/dev tests/engine/intro tests/e2e/intro.spec.ts docs/abertura/MEDICOES.md` · `git commit -m "feat(abertura): desenhista de partículas e página de desenvolvimento"`

### Tarefa 7: Explosão, Sol e Terra

Os atos que o teste de aparência não tinha.

**Arquivos:**
- Modificar: `src/intro/looks.ts`, `src/intro/shapes-procedural.ts` (se a forma precisar de ajuste), `src/intro/particles.ts` (cor por tipo de partícula na Terra)
- Teste: `tests/e2e/intro.spec.ts`

**Interfaces:**
- Consome: `Look`, `lookAt`, `ParticleStage` (Tarefa 6).
- Produz: valores finais de `lookAt` para `explosao` (20–32 s) e `sol-terra` (32–44 s).

- O que se vê (design §6.1): **explosão**: clarão curto, a estrela vira o remanescente em expansão, outras estrelas piscam ao fundo enquanto o contador dispara. **Sol e Terra**: a poeira se achata num disco que gira; o brilho central (o Sol) acende; a câmera aproxima e o disco vira a Terra, que nasce incandescente (`terra.magma`), esfria e fica azul, com continentes (`brilho > 0,5`) e oceanos.

- [ ] **Etapa 1: Escrever o teste que falha** (acrescentar a `tests/e2e/intro.spec.ts`)

```ts
/** Cor média (r, g, b) dos pixels claros do recorte central. */
const corMedia = async (page: Page) => {
  const png = (await page.screenshot({ clip: { x: 400, y: 150, width: 800, height: 600 } })).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data;
    const s = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i]! + d[i + 1]! + d[i + 2]! > 120) { s[0] += d[i]!; s[1] += d[i + 1]!; s[2] += d[i + 2]!; n++; }
    return n ? s.map((v) => v / n) : [0, 0, 0];
  }, png);
};

test('a explosão espalha a luz; a Terra nasce quente e termina azul', async ({ page }) => {
  await abrir(page, '?pausa');
  await page.evaluate(() => (window as any).__intro.seek(19.5));
  const estrela = await claros(page);
  await page.evaluate(() => (window as any).__intro.seek(27));
  expect(await claros(page)).toBeGreaterThan(estrela * 1.5); // a luz ocupa mais tela depois da explosão
  await page.evaluate(() => (window as any).__intro.seek(39));
  const quente = await corMedia(page);
  expect(quente[0]!).toBeGreaterThan(quente[2]!);            // incandescente: mais vermelho que azul
  await page.evaluate(() => (window as any).__intro.seek(43.5));
  const fria = await corMedia(page);
  expect(fria[2]!).toBeGreaterThan(fria[0]!);                // azul
});
```

- [ ] **Etapa 2: Rodar e ver falhar.** `npx playwright test -c playwright.intro.config.ts -g "explosão"`
- [ ] **Etapa 3: Implementar** os valores dos dois atos em `looks.ts` e a cor por tipo de partícula na Terra em `particles.ts`.
- [ ] **Etapa 4: Rodar e ver passar** o teste novo, `tests/engine/intro/looks.test.ts` (continuidade) e `npm run check`.
- [ ] **Etapa 5: Olhar.** Capturar 20, 21, 23, 27, 31, 33, 36, 39, 42 e 43,5 s numa tira e conferir se ficou bonito. Ajustar até ficar; a tira vai para o dono na Tarefa 10.
- [ ] **Etapa 6: Commit.** `git add src/intro tests/e2e/intro.spec.ts` · `git commit -m "feat(abertura): explosão, Sol e Terra"`

### Tarefa 8: Escada da vida contínua e ato final

**Arquivos:**
- Modificar: `src/intro/looks.ts`
- Teste: `tests/e2e/intro.spec.ts`

**Interfaces:**
- Consome: `SEGMENTS`, `frameAt`, `lookAt`.
- Produz: valores finais de `lookAt` para `vida` (44–66 s) e `amanhecer` (66–71 s, sem o clarão em CSS, que é da Tarefa 9).

- Cada forma se desfaz em redemoinho e se recompõe na seguinte (design §6.2): o redemoinho, o sopro e o ruído valem **só durante a transição**; com a forma parada, o ruído cai para o mínimo (0,006) para a figura ficar nítida. O sentido do redemoinho alterna a cada transição. Com a forma parada, o conjunto oscila até ±0,38 rad em torno do eixo vertical, para mostrar volume. Na transição Terra → célula a câmera recua da Terra para o enquadramento das figuras.

- [ ] **Etapa 1: Escrever o teste que falha**

```ts
test('escada da vida: nítida com a forma parada, espalhada no meio da transição', async ({ page }) => {
  await abrir(page, '?pausa');
  for (const [parada, meio] of [[46.8, 48.4], [50.6, 52], [54.2, 55.6], [57.8, 59.2], [61.4, 62.8]]) {
    await page.evaluate((x) => (window as any).__intro.seek(x), parada);
    const nitida = await claros(page);
    await page.evaluate((x) => (window as any).__intro.seek(x), meio);
    expect(await claros(page), `transição em ${meio}s`).toBeGreaterThan(nitida * 1.15);
  }
});

test('ato final: figura humana em pé, no centro, com a cabeça perto do topo', async ({ page }) => {
  await abrir(page, '?pausa&t=67');
  const png = (await page.screenshot()).toString('base64');
  const caixa = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data;
    let x0 = img.width, x1 = 0, y0 = img.height, y1 = 0;
    for (let y = 0; y < img.height * 0.78; y += 2) for (let x = 0; x < img.width; x += 2) { // 0,78: acima da faixa dos textos
      const i = (y * img.width + x) * 4;
      if (d[i]! + d[i + 1]! + d[i + 2]! > 300) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    return { cx: (x0 + x1) / 2 / img.width, topo: y0 / img.height, w: (x1 - x0) / img.width };
  }, png);
  expect(caixa.cx).toBeCloseTo(0.5, 1);
  expect(caixa.topo).toBeLessThan(0.15); // no atlas a cabeça fica a cerca de 8% do topo
  expect(caixa.w).toBeLessThan(0.3);     // corpo estreito e em pé, não uma nuvem espalhada
});
```

- [ ] **Etapa 2: Rodar e ver falhar.**
- [ ] **Etapa 3: Implementar** os valores dos dois atos em `looks.ts`.
- [ ] **Etapa 4: Rodar e ver passar**, mais `looks.test.ts` e `npm run check`.
- [ ] **Etapa 5: Olhar.** Tira com 45, 46,8, 48,4, 50,6, 52, 54,2, 55,6, 57,8, 59,2, 61,4, 62,8 e 67 s.
- [ ] **Etapa 6: Commit.** `git add src/intro/looks.ts tests/e2e/intro.spec.ts` · `git commit -m "feat(abertura): escada da vida contínua e figura humana final"`

### Tarefa 9: Componente da abertura

**Arquivos:**
- Criar: `src/intro/Intro.svelte`
- Modificar: `src/intro/dev/main.ts` (passa a montar o componente com um atlas de mentira)
- Teste: `tests/e2e/intro.spec.ts`

**Interfaces:**
- Consome: `IntroMode`, `markSeen` (Tarefa 3); `frameAt`, `shortFrameAt`, `FLASH_START`, `HANDOFF` (Tarefa 2); `createShapeStore` (Tarefa 5); `createParticleStage`, `lookAt` (Tarefa 6); `PALETTE` (Tarefa 6).
- Produz:

```ts
// propriedades de Intro.svelte
export interface AtlasHandle {
  /** Resolve quando os blocos das camadas iniciais chegaram. */
  whenLoaded(): Promise<void>;
  /** Desenha quadros de aquecimento escondido. Resolve quando o atlas está fluido. */
  warmUp(): Promise<void>;
  /** Liga ou desliga o desenho do atlas. */
  setRendering(on: boolean): void;
  /** Volta à vista inicial, sem animação. */
  resetView(): void;
  readonly theme: 'claro' | 'escuro';
}
interface Props {
  mode: Exclude<IntroMode, 'desligada'>;
  atlas: Promise<AtlasHandle>;      // rejeita se o atlas falhar ao iniciar
  forceWebGL?: boolean;
  /** Chamado uma única vez, quando o atlas já está visível e a abertura pode ser desmontada. */
  onDone: () => void;
}
```

- `window.__intro` passa a ser criado por `Intro.svelte` ao montar e **apagado ao desmontar** (os testes da fase 2 usam a ausência dele como sinal de que a abertura terminou). Ganha `state()` e `doneCount()`.
- O nome do site na pré-tela não é um título (`h1`); o `h1` continua sendo só o do painel do atlas.
- A página de desenvolvimento aceita `?modo=completa|curta`, `?atlas=<ms>` (atraso do atlas de mentira, padrão 3000), `?atlasfalha` e `?falha=<forma>` (o armazém de formas rejeita aquela forma).
- Comportamento:
  - **Pré-tela:** ponto pulsando em CSS e o nome "Atlas Anatomia 3D", até `ParticleStage.warmUp()` resolver. Sem tempo mínimo nem máximo artificiais.
  - **Relógio:** `performance.now()`, pausado enquanto `document.visibilityState !== 'visible'`.
  - **Textos:** contador, segunda linha e frase vêm do `Frame`; a cor do texto passa de `texto.noEscuro` para `texto.noClaro` durante o clarão.
  - **Aquecimento do atlas:** chamar `atlas.warmUp()` assim que `whenLoaded()` resolver **e** a sequência estiver nos atos `nuvem` ou `explosao`; se a decisão da Tarefa 1 foi `aquecer-cedo`, só em `nuvem` ou na pré-tela. No modo curto, chamar logo.
  - **Fim da sequência com o atlas ainda não pronto:** o relógio para em `FLASH_START`, a figura respira, e o clarão só começa quando `warmUp()` resolve.
  - **Clarão:** camada em CSS por cima da tela (gradiente radial que nasce no peito da figura, em 50% × 44% da tela), 1,4 s para subir; no instante `HANDOFF` a tela das partículas some, `atlas.setRendering(true)`; depois o claro recua em 1,6 s (0,8 s no tema escuro). Valores portados de `quadroC` em `spike/abertura/main.ts`.
  - **"Pular":** botão sempre visível no canto inferior direito. Na abertura completa, leva ao modo curto a partir da figura já formada; durante o clarão não faz nada. Apertar duas vezes não muda nada.
  - **Fim:** `markSeen()`, `onDone()` uma única vez, desligar o desenhista (`dispose`).
  - **Falhas:** se o desenhista não iniciar, uma forma falhar ao carregar ou qualquer erro acontecer na abertura, a abertura some sem clarão, liga o desenho do atlas e chama `onDone()`. Se o **atlas** falhar, a abertura some e `onDone()` é chamado, para a mensagem de erro do atlas aparecer.
  - **Menos movimento:** quem monta o componente já passa `mode: 'curta'`.

- [ ] **Etapa 1: Escrever os testes que falham** (acrescentar a `tests/e2e/intro.spec.ts`; `state()` devolve `'pre-tela' | 'tocando' | 'esperando-atlas' | 'clarao' | 'fim'`; na página de desenvolvimento o componente continua montado depois do fim, para o estado poder ser lido)

```ts
const estado = (page: Page) => page.evaluate(() => (window as any).__intro.state());
const feitos = (page: Page) => page.evaluate(() => (window as any).__intro.doneCount());

test('modo curto: forma a figura, espera o atlas e entrega uma vez só', async ({ page }) => {
  await abrir(page, '?modo=curta&atlas=2500');
  await expect.poll(() => estado(page), { timeout: 15_000 }).toBe('esperando-atlas');
  await expect(page.getByText('Hoje')).toBeVisible();
  await expect.poll(() => estado(page), { timeout: 15_000 }).toBe('fim');
  expect(await feitos(page)).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('atlas.abertura'))).toBe('vista');
});

test('"Pular" duas vezes entrega uma vez só; durante o clarão não recomeça', async ({ page }) => {
  await abrir(page, '?modo=completa&atlas=500');
  await page.getByRole('button', { name: 'Pular' }).click();
  await page.getByRole('button', { name: 'Pular' }).click({ timeout: 1000 }).catch(() => {}); // o botão pode já ter sumido
  await expect.poll(() => estado(page), { timeout: 15_000 }).toBe('fim');
  expect(await feitos(page)).toBe(1);
});

test('aba escondida: o relógio para e continua de onde estava', async ({ page }) => {
  await abrir(page, '?modo=completa');
  await expect.poll(() => estado(page)).toBe('tocando');
  const esconder = (oculta: boolean) =>
    page.evaluate((o) => {
      Object.defineProperty(document, 'visibilityState', { value: o ? 'hidden' : 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, oculta);
  await esconder(true);
  const antes = (await page.evaluate(() => (window as any).__intro.info())).t;
  await page.waitForTimeout(2500);
  await esconder(false);
  const depois = (await page.evaluate(() => (window as any).__intro.info())).t;
  expect(depois - antes).toBeLessThan(0.5);
});

test('forma que falha ao carregar: a abertura desiste e entrega o atlas', async ({ page }) => {
  await abrir(page, '?modo=curta&falha=humano&atlas=300');
  await expect.poll(() => estado(page), { timeout: 15_000 }).toBe('fim');
  expect(await feitos(page)).toBe(1);
});

test('atlas que falha ao iniciar: a abertura sai da frente', async ({ page }) => {
  await abrir(page, '?modo=completa&atlasfalha');
  await expect.poll(() => estado(page), { timeout: 15_000 }).toBe('fim');
  expect(await feitos(page)).toBe(1);
});

test('abertura completa: textos do começo e contador no fim', async ({ page }) => {
  await abrir(page, '?modo=completa&atlas=500');
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => (window as any).__intro.seek(64));
  await expect(page.getByText('Homo sapiens')).toBeVisible();
  await page.evaluate(() => (window as any).__intro.play());
  await expect.poll(() => estado(page), { timeout: 30_000 }).toBe('fim');
  expect(await feitos(page)).toBe(1);
});
```

- [ ] **Etapa 2: Rodar e ver falhar.** `npx playwright test -c playwright.intro.config.ts`
- [ ] **Etapa 3: Implementar `Intro.svelte`** e adaptar a página de desenvolvimento.
- [ ] **Etapa 4: Rodar e ver passar** toda a `tests/e2e/intro.spec.ts`, `npx vitest run tests/engine/intro` e `npm run check`.
- [ ] **Etapa 5: Commit.** `git add src/intro tests/e2e/intro.spec.ts` · `git commit -m "feat(abertura): componente com pré-tela, textos, Pular e entrega"`

### Tarefa 10: Aprovação visual do dono (portão)

**Arquivos:**
- Criar: `docs/abertura/capturas/*.png`, `docs/abertura/abertura.webm`
- Modificar: `docs/abertura/MEDICOES.md`

- [ ] **Etapa 1: Tiras por ato.** Uma tira de capturas por ato (os instantes das Tarefas 7 e 8, mais 3, 8, 12,5, 14 e 18 s), a 1600 × 900.
- [ ] **Etapa 2: Vídeo.** Gravar a sequência completa, do começo ao fim, em 1280 × 720.
- [ ] **Etapa 3: Medir a sequência inteira** a 2560 × 1440, sozinha e com o atlas num `iframe` por baixo (como na Tarefa 1). Anotar média e pior quadro por ato em `docs/abertura/MEDICOES.md`.
- [ ] **Etapa 4: Mostrar ao dono** as tiras, o vídeo, os números e o endereço da página de desenvolvimento. Dizer o que mudou em relação ao design e quais pontos fracos eu mesmo vejo.
- [ ] **Etapa 5: Esperar.** A fase 2 só começa com a aprovação do visual **e** o "pode" para editar os arquivos do atlas. Ajustes pedidos pelo dono voltam para as Tarefas 7 a 9.
- [ ] **Etapa 6: Commit.** `git add docs/abertura` · `git commit -m "docs(abertura): capturas, vídeo e medições da sequência completa"`

---

# Fase 2 — dentro do atlas (só com o "pode" do dono)

Antes de começar, na área separada:

1. `git merge main` (ou o nome do ramo principal), para trazer o estado mais recente do atlas. Resolver conflitos, se houver; só os arquivos da abertura são nossos.
2. Ligar os dados do atlas, que não são versionados: criar junções de `public/models` e `public/data` apontando para as pastas da pasta do atlas (`cmd //c mklink /J public\\models D:\\IA\\projetos\\Medicine\\public\\models`, e o mesmo para `data`). São só leitura daqui.
3. Reler `src/App.svelte`, `src/engine/engine.ts`, `playwright.config.ts`, `package.json` e `.gitignore`: o outro chat pode tê-los mudado desde que este plano foi escrito.
4. Na fase 2 os testes de navegador rodam contra a área separada. Em `playwright.config.ts` do ramo, a porta passa a vir de `process.env.ATLAS_PORT ?? 5173`, e os comandos desta fase usam `ATLAS_PORT=5175`.

### Tarefa 11: Ganchos no motor do atlas

**Arquivos:**
- Modificar: `src/engine/engine.ts`, `src/App.svelte` (só a leitura de `?pausado`), `src/intro/looks.ts`, `playwright.config.ts` (porta por `ATLAS_PORT`)
- Teste: `tests/e2e/intro-atlas.spec.ts`

**Interfaces:**
- Produz:

```ts
// src/engine/engine.ts
/** Vista inicial do atlas (antes: TARGET, CAMERA_Y e DISTANCE privados). */
export const HOME_VIEW = { target: [0, 0.87, 0], cameraY: 1.0, distance: 3.2, fov: 35 } as const;

export function createEngine(canvas: HTMLCanvasElement, opts?: { forceWebGL?: boolean; theme?: ThemeId; startPaused?: boolean }): Promise<Engine>;

export interface Engine {
  // … o que já existe …
  whenLoaded(): Promise<void>;          // blocos das camadas ligadas carregados
  warmUp(frames?: number): Promise<void>; // desenha `frames` quadros (padrão 8) mesmo pausado; resolve com a GPU ociosa
  setRendering(on: boolean): void;
  readonly rendering: boolean;
  resetView(): void;                    // sai do foco e volta à vista inicial, sem animação
}
```

- Sem `startPaused`, o motor se comporta exatamente como hoje. Com `startPaused: true`, carrega os blocos e **não** desenha até `warmUp()` ou `setRendering(true)`.
- Ao voltar a desenhar, chamar `env.invalidateShadows()` (regra do motor: sombra só é refeita quando algo muda).
- `src/intro/looks.ts` passa a importar `HOME_VIEW` em vez de repetir os números.

- [ ] **Etapa 1: Escrever os testes que falham.** O gancho `window.__atlas` ganha `rendering: boolean`, `setRendering(on)`, `warmUp()` e `resetView()`; a página aceita `?pausado` para iniciar com `startPaused` (parâmetro de teste, lido em `src/App.svelte`, onde `createEngine` é chamado).

```ts
// tests/e2e/intro-atlas.spec.ts
import { expect, test } from '@playwright/test';
import { atlas, pixelStats, ready } from './helpers';

const corpo = { x: 650, y: 200, width: 300, height: 400 };

test('motor pausado carrega tudo e não desenha; aquecido e ligado, desenha', async ({ page }) => {
  await page.goto('/?semabertura&pausado');
  await ready(page);
  expect(await atlas(page, 'a.rendering')).toBe(false);
  expect((await atlas(page, 'a.stats()')).drawCalls).toBe(0);
  await atlas(page, 'await a.warmUp()');
  expect(await atlas(page, 'a.rendering')).toBe(false);
  expect((await atlas(page, 'a.stats()')).drawCalls).toBeGreaterThan(0);
  await atlas(page, 'a.setRendering(true)');
  await page.waitForTimeout(500);
  const { maxLuma, luma } = await pixelStats(page, corpo);
  expect(maxLuma - luma).toBeGreaterThan(20); // há um corpo desenhado, não um fundo liso
});

test('resetView sai do foco e volta à vista inicial', async ({ page }) => {
  await page.goto('/?semabertura');
  await ready(page);
  await atlas(page, `a.focus('liver')`);
  await atlas(page, 'a.orbitTo(90)');
  await atlas(page, 'a.resetView()');
  expect(await atlas(page, 'a.focusPath')).toEqual([]);
  const [x] = await atlas<[number, number]>(page, `a.screenOf('body-of-sternum')`);
  expect(x).toBeGreaterThan(770); // o esterno volta ao centro da tela de 1600 px
  expect(x).toBeLessThan(830);
});

test('sem pausa, o motor continua igual', async ({ page }) => {
  await page.goto('/?semabertura');
  await ready(page);
  expect(await atlas(page, 'a.rendering')).toBe(true);
});
```

Os ids `liver` e `body-of-sternum` são os usados em `tests/e2e/navigation.spec.ts` e `tests/e2e/ui.spec.ts`.

- [ ] **Etapa 2: Rodar e ver falhar.** `ATLAS_PORT=5175 npx playwright test --project=e2e tests/e2e/intro-atlas.spec.ts`
- [ ] **Etapa 3: Implementar** em `src/engine/engine.ts` e a leitura de `?pausado` em `src/App.svelte`.
- [ ] **Etapa 4: Rodar e ver passar** o arquivo novo **e a suíte inteira** (`npm run test:e2e`, `npm test`, `npm run check`). Esperado: nenhum teste antigo muda de resultado.
- [ ] **Etapa 5: Commit.** `git add src/engine/engine.ts src/App.svelte src/intro/looks.ts playwright.config.ts tests/e2e/intro-atlas.spec.ts` · `git commit -m "feat(motor): pausa do desenho, aquecimento, sinal de carregado e vista inicial exportada"`

### Tarefa 12: A abertura dentro do atlas

**Arquivos:**
- Modificar: `src/App.svelte`, `playwright.config.ts`, `package.json`, `.gitignore`
- Criar: `src/ui/ReplayIntro.svelte`
- Teste: `tests/e2e/intro-atlas.spec.ts`

**Interfaces:**
- Consome: `Intro.svelte` e `AtlasHandle` (Tarefa 9); `resolveIntroMode` (Tarefa 3); os ganchos do motor (Tarefa 11).

- `App.svelte`:
  - Calcula o modo com `resolveIntroMode(location.search, guardado, matchMedia('(prefers-reduced-motion: reduce)').matches)`.
  - Modo `desligada`: nada da abertura é importado; o atlas liga como hoje (`startPaused` falso). O texto "Iniciando…" continua existindo só nesse modo.
  - Outros modos: importa `Intro.svelte` sob demanda, liga o motor com `startPaused: true`, monta a abertura por cima e deixa painel, trilha, cartões e rodapé invisíveis (`visibility: hidden`) até `onDone`.
  - Passa à abertura um `AtlasHandle` feito a partir do motor.
  - Parâmetros só de teste: `?pausado` (liga o motor com `startPaused`, sem abertura) e `?atlaslento` (o `warmUp` do `AtlasHandle` espera 4 s a mais).
- `ReplayIntro.svelte`: botão "Rever a abertura" no painel. Ao clicar: `engine.resetView()`, `engine.setRendering(false)`, esconde a interface e monta a abertura no modo `completa`.
- `playwright.config.ts`: a origem do `storageState` usa a mesma porta de `ATLAS_PORT`. Os projetos `e2e` e `perf` passam a usar `storageState: { cookies: [], origins: [{ origin: <endereço base>, localStorage: [{ name: 'atlas.abertura', value: 'desligada' }] }] }`.
- `package.json`: `"intro": "tsx tools/intro/build.ts"`. `.gitignore`: `public/intro/`.

- [ ] **Etapa 1: Escrever os testes que falham** (acrescentar a `tests/e2e/intro-atlas.spec.ts`; estes testes usam `?abertura`, que passa por cima do desligamento compartilhado, ou limpam o armazenamento)

```ts
const semLembrete = (page: import('@playwright/test').Page) => page.addInitScript(() => localStorage.removeItem('atlas.abertura'));
const introEstado = (page: import('@playwright/test').Page) => page.evaluate(() => (window as any).__intro?.state() ?? 'sem-abertura');

test('primeira visita: abertura completa, interface escondida, e no fim o atlas responde', async ({ page }) => {
  await semLembrete(page);
  await page.goto('/');
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Atlas Anatomia 3D', level: 1 })).toBeHidden();
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
  await expect(page.getByRole('heading', { name: 'Atlas Anatomia 3D', level: 1 })).toBeVisible();
  await ready(page);
  expect(await atlas(page, 'a.rendering')).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('atlas.abertura'))).toBe('vista');
});

test('segunda visita: só o trecho final', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('atlas.abertura', 'vista'));
  await page.goto('/');
  await expect(page.getByText('Hoje')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toHaveCount(0);
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
});

test('quem pede menos movimento recebe a versão curta, mesmo na primeira visita', async ({ page }) => {
  await semLembrete(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByText('Hoje')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toHaveCount(0);
});

test('?semabertura e o desligamento dos testes: nada da abertura é carregado', async ({ page }) => {
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(r.url()));
  await page.goto('/');
  await ready(page);
  // o módulo leve que decide o modo (intro-state) pode ser carregado; o componente, o desenhista e os arquivos das figuras não
  const pesado = /Intro[.]svelte|particles|shapes|[/]intro[/][^/?]+[.](png|bin|json)/;
  expect(pedidos.filter((u) => pesado.test(u))).toEqual([]);
});

test('"Rever a abertura" com o atlas focado numa parte: a entrega volta à vista inicial', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await atlas(page, `a.focus('liver')`);
  await atlas(page, 'a.orbitTo(120)');
  await page.getByRole('button', { name: 'Rever a abertura' }).click();
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
  expect(await atlas(page, 'a.focusPath')).toEqual([]);
  const [x] = await atlas<[number, number]>(page, `a.screenOf('body-of-sternum')`);
  expect(x).toBeGreaterThan(770);
  expect(x).toBeLessThan(830);
});

test('janela redimensionada durante a abertura: a figura continua sobre o corpo do atlas', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('atlas.abertura', 'vista'));
  await page.goto('/?atlaslento'); // parâmetro de teste: atrasa o aviso de pronto em 4 s, para dar tempo de redimensionar
  await expect(page.getByText('Hoje')).toBeVisible({ timeout: 30_000 });
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.waitForTimeout(800);
  const figura = await pixelStats(page, { x: 450, y: 100, width: 200, height: 600 }); // centro da janela nova
  expect(figura.maxLuma).toBeGreaterThan(120);
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
  const corpoNovo = await pixelStats(page, { x: 450, y: 100, width: 200, height: 600 });
  expect(corpoNovo.maxLuma - corpoNovo.luma).toBeGreaterThan(20);
});
```

- [ ] **Etapa 2: Rodar e ver falhar.** `ATLAS_PORT=5175 npx playwright test --project=e2e tests/e2e/intro-atlas.spec.ts`
- [ ] **Etapa 3: Implementar** as mudanças de `App.svelte`, `ReplayIntro.svelte`, `playwright.config.ts`, `package.json` e `.gitignore`. Rodar `npm run intro`.
- [ ] **Etapa 4: Rodar e ver passar**, com `ATLAS_PORT=5175`: `npm run test:e2e` inteiro, `npm test`, `npm run check` e `npm run bench`. Esperado: testes antigos sem mudança de resultado; o benchmark dentro da variação normal de `perf/REPORT.md`.
- [ ] **Etapa 5: Commit.**

```bash
git add src/App.svelte src/ui/ReplayIntro.svelte playwright.config.ts package.json .gitignore tests/e2e/intro-atlas.spec.ts
git commit -m "feat(abertura): abertura no atlas, versão curta para quem volta e botão de rever"
```

### Tarefa 13: Medições finais, registros e limpeza

**Arquivos:**
- Modificar: `docs/DECISIONS.md`, `src/ui/Credits.svelte`, `docs/superpowers/specs/2026-11-20-abertura-cosmica-design.md`
- Criar: `docs/ASSETS_LICENSES.md`
- Apagar (com o "pode" do dono): `spike/`, a entrada `abertura-teste` de `.claude/launch.json`, a linha `spike/` de `.git/info/exclude`

- [ ] **Etapa 1: Medir a abertura real**, no Edge a 2560 × 1440 e a 3840 × 2160, primeira visita com o cache do navegador vazio: média e pior quadro por ato, tempo de pré-tela, e o tempo entre o fim da sequência e o atlas visível. Repetir para a versão curta. Comparar com a meta de fluidez.
- [ ] **Etapa 2: Se a meta não for atingida**, aplicar o plano B do design §7.5 (preparação do atlas concentrada na pré-tela e no ato 1), medir de novo e registrar os dois resultados.
- [ ] **Etapa 3: Capturas** de cada ato e da entrega nos temas claro e escuro, em `docs/abertura/capturas/`.
- [ ] **Etapa 4: `docs/DECISIONS.md`:** seção "Abertura cósmica" com as decisões, os números medidos e o que mudou em relação ao design.
- [ ] **Etapa 5: `docs/ASSETS_LICENSES.md`:** as cinco imagens (geradas pelo dono no ChatGPT em 20/11/2026 a partir de `arte/abertura/BRIEFING.md`) e a figura humana (derivada do modelo do atlas, mesma licença).
- [ ] **Etapa 6: Créditos e aviso.** Em `src/ui/Credits.svelte`, acrescentar a origem das imagens da abertura e um aviso curto: a abertura é uma encenação com datas aproximadas e simplificações (design §6.3). É o aviso que o dono pediu para o caso de publicação.
- [ ] **Etapa 7: Atualizar o design** com o que mudou na construção.
- [ ] **Etapa 8: Perguntar ao dono** se o teste descartável pode ser apagado. Com o "pode": apagar `spike/`, tirar a entrada `abertura-teste` de `.claude/launch.json` e a linha de `.git/info/exclude`.
- [ ] **Etapa 9: Rodar tudo uma última vez** na área separada: `npm run check`, `npm test`, `npm run test:e2e`.
- [ ] **Etapa 10: Commit.** `git add docs/DECISIONS.md docs/ASSETS_LICENSES.md docs/abertura docs/superpowers/specs/2026-11-20-abertura-cosmica-design.md src/ui/Credits.svelte .claude/launch.json` · `git commit -m "docs(abertura): medições finais, licenças, aviso e limpeza do teste descartável"`
- [ ] **Etapa 11: Juntar ao ramo principal, com o "pode" do dono.** Perguntar ao dono se o outro chat está parado. Na área separada: `git merge main`, rodar tudo de novo. Na pasta do atlas: `git merge abertura`, `npm run intro`, e abrir o site para conferir. Depois: `git worktree remove ../Medicine-abertura`.

---

## Fora do escopo

Som; versão para celular; mais formas na escada da vida; conferência das datas página por página (fica para antes de uma publicação, design §11).
