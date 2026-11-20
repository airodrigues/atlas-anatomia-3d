<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from './engine/engine';
  import { cssColor } from './engine/color-math';
  import { resolveTheme, THEME_STORAGE_KEY, THEMES, type ThemeId } from './engine/themes';
  import LayerPanel from './ui/LayerPanel.svelte';
  import InfoCard from './ui/InfoCard.svelte';
  import DetailPanel from './ui/DetailPanel.svelte';
  import Breadcrumb from './ui/Breadcrumb.svelte';
  import Credits from './ui/Credits.svelte';
  import Disclaimer from './ui/Disclaimer.svelte';
  import { AVISO } from './ui/names';
  import DebugOverlay from './ui/DebugOverlay.svelte';
  import ThemeToggle from './ui/ThemeToggle.svelte';
  import ModeSelect from './ui/ModeSelect.svelte';
  import BodySelect from './ui/BodySelect.svelte';
  import { BODY_STORAGE_KEY, resolveBody, type Body } from './engine/body';
  import HeightControl from './ui/HeightControl.svelte';
  import ReplayIntro from './ui/ReplayIntro.svelte';
  import type { Component, ComponentProps } from 'svelte';
  import { INTRO_STORAGE_KEY, resolveIntroMode, type IntroMode } from './intro/intro-state';
  import { PALETTE } from './intro/palette';
  // só os tipos: o componente da abertura é baixado sob demanda
  import type Intro from './intro/Intro.svelte';
  import type { AtlasHandle } from './intro/Intro.svelte';
  type IntroProps = ComponentProps<typeof Intro>;

  let canvas: HTMLCanvasElement;
  let engine: Engine | null = $state(null);
  let error = $state('');

  const read = (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  /** Sem armazenamento (janela privada), a escolha só não é lembrada. */
  const remember = (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // nada a fazer
    }
  };

  /** Cores da interface vêm da ficha do tema, como variáveis CSS. */
  function applyUiTheme(id: ThemeId): void {
    const ui = THEMES[id].ui;
    const root = document.documentElement;
    root.dataset.tema = id;
    root.style.setProperty('--texto', cssColor(ui.text));
    root.style.setProperty('--texto-suave', cssColor(ui.textDim));
    root.style.setProperty('--painel', cssColor(ui.panel, 0.92));
    root.style.setProperty('--borda', cssColor(ui.panelBorder));
    root.style.setProperty('--destaque', cssColor(ui.accent));
    root.style.setProperty('--faixa-rodape', cssColor(ui.footerBand, 0.9));
    root.style.setProperty('--fundo', cssColor(THEMES[id].background.bottom));
  }

  const initialTheme = resolveTheme(location.search, read(THEME_STORAGE_KEY));
  const initialBody = resolveBody(location.search, read(BODY_STORAGE_KEY));
  applyUiTheme(initialTheme);

  // ── Abertura ──────────────────────────────────────────────────────────
  // Primeira visita: sequência completa. Quem volta (ou pediu menos movimento): só o trecho final.
  // Desligada (testes, ?semabertura): nada dela é carregado e o atlas liga como sempre.
  const query = new URLSearchParams(location.search);
  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const firstMode: IntroMode = resolveIntroMode(location.search, read(INTRO_STORAGE_KEY), reducedMotion);
  /** A abertura em cena (null = nenhuma). `key` muda a cada vez, para o componente recomeçar do zero. */
  let intro: { mode: 'completa' | 'curta'; atlas: Promise<AtlasHandle>; body: Body; key: number } | null = $state(null);
  let IntroView: Component<IntroProps> | null = $state(null);
  /** Painel, cartões e rodapé só existem com o atlas à vista: aparecem quando o clarão da abertura começa a recuar. */
  let uiVisible = $state(firstMode === 'desligada');
  /** Número da abertura que ainda cobre o atlas (0 = nenhuma). Só ela pode pausar o desenho do atlas. */
  let covering = 0;
  let introCount = 0;

  /** O que a abertura enxerga do atlas. */
  const handleFor = (e: Engine, id: number): AtlasHandle => ({
    whenLoaded: () => e.whenLoaded(),
    warmUp: async () => {
      await e.warmUp();
      if (query.has('atlaslento')) await new Promise((r) => setTimeout(r, 4000)); // só para testes: dá tempo de mexer na janela
      // pronto e escondido: o atlas fica parado enquanto a animação toca, para não disputar a placa de vídeo
      if (covering === id) e.setRendering(false);
    },
    setRendering: (on) => e.setRendering(on),
    resetView: () => e.snapHome(),
    get theme() {
      return e.theme;
    },
  });
  function startIntro(mode: 'completa' | 'curta', atlas: Promise<Engine>, body: Body): void {
    const id = ++introCount;
    covering = id;
    uiVisible = false;
    intro = { mode, atlas: atlas.then((e) => handleFor(e, id)), body, key: id };
    // o componente (e o desenhista de partículas) só é baixado quando há abertura para tocar
    if (!IntroView) import('./intro/Intro.svelte').then((m) => (IntroView = m.default), () => endIntro(id));
  }
  /** O atlas começa a aparecer por trás do clarão. */
  function revealAtlas(id: number): void {
    if (covering !== id) return;
    covering = 0;
    uiVisible = true;
  }
  function endIntro(id: number): void {
    if (intro?.key !== id) return;
    revealAtlas(id);
    engine?.setRendering(true); // garantia: o atlas nunca fica parado depois que a abertura sai
    intro = null;
  }
  /** Botão "Rever a abertura": o atlas volta à vista inicial e a sequência completa toca por cima. */
  function replayIntro(): void {
    if (!engine || intro) return;
    engine.snapHome();
    // quem pausa o atlas é a própria abertura, depois de conferir que ele está preparado (como na primeira visita)
    startIntro('completa', Promise.resolve(engine), engine.body);
  }

  onMount(() => {
    let disposed = false;
    // o motor (Three.js) é carregado à parte, para a página abrir antes dele
    const starting = import('./engine/engine').then(({ createEngine }) => createEngine(canvas, { forceWebGL: query.has('webgl'), theme: initialTheme, body: initialBody }));
    starting.then(
      (e) => {
        if (disposed) return e.dispose();
        e.onTheme((id) => {
          applyUiTheme(id);
          remember(THEME_STORAGE_KEY, id);
        });
        e.onBody((b) => remember(BODY_STORAGE_KEY, b));
        engine = e;
      },
      (e) => (error = (e as Error).message),
    );
    if (firstMode !== 'desligada') startIntro(firstMode, starting, initialBody);
    return () => {
      disposed = true;
      engine?.dispose();
    };
  });
</script>

<canvas bind:this={canvas}></canvas>

{#if uiVisible}
  <aside class="panel">
    <h1>Atlas Anatomia 3D</h1>
    {#if error}
      <p class="error">Erro ao iniciar: {error}</p>
    {:else if !engine}
      <p>Iniciando…</p>
    {:else}
      <BodySelect {engine} />
      <LayerPanel {engine} />
      <ModeSelect {engine} />
      <ThemeToggle {engine} />
    {/if}
  </aside>

  {#if engine}
    <Breadcrumb {engine} />
    <HeightControl {engine} />
    <DetailPanel {engine} />
    <InfoCard {engine} />
    <DebugOverlay {engine} />
  {/if}

  <footer>
    <span>{AVISO} <Disclaimer /></span>
    <span>Modelos: BodyParts3D (CC BY-SA 2.1 JP) · Z-Anatomy (CC BY-SA 4.0) · HRA/HuBMAP (CC BY 4.0) · Textos: Wikipédia (CC BY-SA) · <Credits />{#if engine} · <ReplayIntro onReplay={replayIntro} />{/if}</span>
  </footer>
{/if}

{#if intro}
  {#if !uiVisible}
    <!-- cobre o atlas desde o primeiro instante, na cor da pré-tela, enquanto o componente da abertura não chega -->
    <div class="capa" style="background: {PALETTE.preTela.fundo}"></div>
  {/if}
  {#if IntroView}
    {#key intro.key}
      {@const id = intro.key}
      <IntroView mode={intro.mode} atlas={intro.atlas} body={intro.body} forceWebGL={query.has('webgl')} onReveal={() => revealAtlas(id)} onDone={() => endIntro(id)} />
    {/key}
  {/if}
{/if}

<style>
  :global(html, body) {
    margin: 0;
    height: 100%;
    overflow: hidden;
    background: var(--fundo);
    color: var(--texto);
    font-family: system-ui, sans-serif;
  }
  canvas {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    display: block;
  }
  .capa {
    position: fixed;
    inset: 0;
    z-index: 9;
  }
  .panel {
    position: fixed;
    top: 16px;
    left: 16px;
    padding: 12px 16px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 10px;
    font-size: 14px;
    max-width: 280px;
  }
  h1 {
    font-size: 16px;
    margin: 0 0 6px;
  }
  .error {
    color: #c0392b;
  }
  footer {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    padding: 6px 16px;
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    background: var(--faixa-rodape);
    color: var(--texto);
    pointer-events: none;
  }
</style>
