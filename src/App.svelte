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
  import { BODY_STORAGE_KEY, resolveBody } from './engine/body';
  import HeightControl from './ui/HeightControl.svelte';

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

  onMount(() => {
    let disposed = false;
    // o motor (Three.js) é carregado à parte, para a página abrir antes dele
    import('./engine/engine')
      .then(({ createEngine }) => createEngine(canvas, { forceWebGL: new URLSearchParams(location.search).has('webgl'), theme: initialTheme, body: initialBody }))
      .then(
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
    return () => {
      disposed = true;
      engine?.dispose();
    };
  });
</script>

<canvas bind:this={canvas}></canvas>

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
  <span>Modelos: BodyParts3D (CC BY-SA 2.1 JP) · Z-Anatomy (CC BY-SA 4.0) · HRA/HuBMAP (CC BY 4.0) · Textos: Wikipédia (CC BY-SA) · <Credits /></span>
</footer>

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
