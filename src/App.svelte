<script lang="ts">
  import { onMount } from 'svelte';
  import { createEngine, type Engine } from './engine/engine';
  import LayerPanel from './ui/LayerPanel.svelte';
  import HoverLabel from './ui/HoverLabel.svelte';
  import DebugOverlay from './ui/DebugOverlay.svelte';

  let canvas: HTMLCanvasElement;
  let engine: Engine | null = $state(null);
  let error = $state('');

  onMount(() => {
    let disposed = false;
    createEngine(canvas, { forceWebGL: new URLSearchParams(location.search).has('webgl') }).then(
      (e) => {
        if (disposed) e.dispose();
        else engine = e;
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
    <LayerPanel {engine} />
  {/if}
</aside>

{#if engine}
  <HoverLabel {engine} />
  <DebugOverlay {engine} />
{/if}

<footer>
  <span>Conteúdo educativo. Não substitui avaliação médica.</span>
  <span>Modelos: BodyParts3D (DBCLS, CC BY-SA 2.1 JP) · Z-Anatomy (CC BY-SA 4.0)</span>
</footer>

<style>
  :global(html, body) {
    margin: 0;
    height: 100%;
    overflow: hidden;
    background: #05090f;
    color: #d8eef5;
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
    background: rgba(8, 18, 28, 0.78);
    border: 1px solid rgba(61, 232, 255, 0.25);
    border-radius: 10px;
    font-size: 14px;
    max-width: 280px;
  }
  h1 {
    font-size: 16px;
    margin: 0 0 6px;
  }
  .error {
    color: #ff8080;
  }
  footer {
    position: fixed;
    bottom: 10px;
    left: 16px;
    right: 16px;
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    opacity: 0.7;
    pointer-events: none;
  }
</style>
