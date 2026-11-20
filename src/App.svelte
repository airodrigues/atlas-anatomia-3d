<script lang="ts">
  import { onMount } from 'svelte';
  import { startDebugViewer, type DebugViewer } from './viewer/debug-viewer';
  import { ALL_LAYERS, type Layer, type Structure } from '../tools/pipeline/types';
  import { DEFAULT_LAYER_STATE, LAYER_LABELS } from './viewer/tissue-colors';

  let canvas: HTMLCanvasElement;
  let viewer: DebugViewer | null = $state(null);
  let loaded = $state(0);
  let total = $state(0);
  let hovered: Structure | null = $state(null);
  let error = $state('');
  const layers: Record<Layer, boolean> = $state({ ...DEFAULT_LAYER_STATE });

  onMount(async () => {
    try {
      const v = await startDebugViewer(canvas, (l, t) => {
        loaded = l;
        total = t;
      });
      v.onHover((s) => (hovered = s));
      viewer = v;
    } catch (e) {
      error = (e as Error).message;
    }
  });

  function toggle(layer: Layer) {
    layers[layer] = !layers[layer];
    viewer?.setLayerVisible(layer, layers[layer]);
  }
</script>

<canvas bind:this={canvas}></canvas>

<aside class="panel">
  <h1>Atlas Anatomia 3D <small>validação · Plano 1</small></h1>
  {#if error}
    <p class="error">Erro: {error}</p>
  {:else if !viewer}
    <p>Carregando {loaded}/{total || '…'} blocos…</p>
  {:else}
    <p>{viewer.structureCount} estruturas carregadas</p>
  {/if}
  <ul>
    {#each ALL_LAYERS as layer (layer)}
      <li>
        <label><input type="checkbox" checked={layers[layer]} onchange={() => toggle(layer)} /> {LAYER_LABELS[layer]}</label>
      </li>
    {/each}
  </ul>
  {#if viewer}
    <div class="views">
      <button onclick={() => viewer?.setView('front')}>Frente</button>
      <button onclick={() => viewer?.setView('side')}>Perfil</button>
      <button onclick={() => viewer?.setView('back')}>Costas</button>
    </div>
  {/if}
</aside>

{#if hovered}
  <div class="hover">
    <strong>{hovered.display}{hovered.side ? ` (${hovered.side === 'l' ? 'esquerdo' : 'direito'})` : ''}</strong>
    <span>{LAYER_LABELS[hovered.layer]} · {hovered.tissue}</span>
  </div>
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
    max-width: 260px;
  }
  h1 {
    font-size: 16px;
    margin: 0 0 6px;
  }
  small {
    display: block;
    font-weight: 400;
    opacity: 0.6;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 8px 0;
  }
  li {
    margin: 3px 0;
  }
  .views {
    display: flex;
    gap: 6px;
  }
  button {
    background: #0e2433;
    color: #d8eef5;
    border: 1px solid rgba(61, 232, 255, 0.35);
    border-radius: 6px;
    padding: 4px 8px;
    cursor: pointer;
  }
  .error {
    color: #ff8080;
  }
  .hover {
    position: fixed;
    top: 16px;
    right: 16px;
    padding: 10px 14px;
    background: rgba(8, 18, 28, 0.85);
    border: 1px solid rgba(61, 232, 255, 0.35);
    border-radius: 10px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .hover span {
    font-size: 12px;
    opacity: 0.7;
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
  }
</style>
