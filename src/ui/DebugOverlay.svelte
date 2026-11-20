<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine, EngineStats } from '../engine/engine';

  // Medidor de desempenho: alterna com F2.
  let { engine }: { engine: Engine } = $props();
  let visible = $state(false);
  let s: EngineStats | null = $state(null);

  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'F2') return;
      e.preventDefault();
      visible = !visible;
      if (visible) s = engine.stats();
    };
    const timer = setInterval(() => {
      if (visible) s = engine.stats();
    }, 500);
    window.addEventListener('keydown', onKey);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  });

  const n = (v: number) => v.toLocaleString('pt-BR');
</script>

{#if visible && s}
  <dl data-testid="debug-overlay">
    <dt>Motor</dt>
    <dd>{s.backend}</dd>
    <dt>FPS</dt>
    <dd>{s.fps.toFixed(0)}</dd>
    <dt>Quadro (média / p95)</dt>
    <dd>{s.avgMs.toFixed(1)} / {s.p95Ms.toFixed(1)} ms</dd>
    <dt>Resolução</dt>
    <dd>{s.renderSize[0]}×{s.renderSize[1]}</dd>
    <dt>Detecção</dt>
    <dd>{s.pickMs.toFixed(1)} ms</dd>
    <dt>Comandos de desenho</dt>
    <dd>{n(s.drawCalls)}</dd>
    <dt>Triângulos</dt>
    <dd>{n(s.triangles)}</dd>
    <dt>Estruturas</dt>
    <dd>{n(s.structures)}</dd>
    <dt>Blocos</dt>
    <dd>{s.loadedChunks}/{s.totalChunks}</dd>
  </dl>
{/if}

<style>
  dl {
    position: fixed;
    top: 16px;
    right: 16px;
    margin: 0;
    padding: 10px 14px;
    display: grid;
    grid-template-columns: auto auto;
    gap: 2px 14px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 8px;
    font: 12px ui-monospace, Consolas, monospace;
    pointer-events: none;
  }
  dt {
    color: var(--texto-suave);
  }
  dd {
    margin: 0;
    text-align: right;
    color: var(--destaque);
  }
</style>
