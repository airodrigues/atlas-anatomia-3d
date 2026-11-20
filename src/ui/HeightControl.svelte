<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';

  // Controle lateral: sobe e desce a vista pelo corpo (dos pés à cabeça) sem mudar o ângulo nem o zoom.
  let { engine }: { engine: Engine } = $props();
  const range = $derived(engine.heightRange);
  let height = $state(0);
  const STEP = 0.1; // metros por toque nas setas

  onMount(() => {
    height = engine.cameraHeight;
    // mão única: o motor avisa a altura; o controle só manda quando o usuário mexe
    return engine.onCamera((h) => (height = h));
  });

  // se a câmera foi levada para fora da faixa (arrasto, zoom), o marcador para na ponta; a câmera não é puxada de volta
  const shown = $derived(Math.min(range[1], Math.max(range[0], height)));
</script>

<div class="height" data-testid="controle-altura" role="group" aria-label="Altura da vista">
  <span class="end">Cabeça</span>
  <button type="button" data-testid="subir" title="Subir a vista" aria-label="Subir a vista" onclick={() => engine.setCameraHeight(height + STEP)}>▲</button>
  <input
    type="range"
    data-testid="altura"
    aria-label="Altura da vista, dos pés à cabeça"
    title="Arraste para subir ou descer pelo corpo"
    min={range[0]}
    max={range[1]}
    step="any"
    value={shown}
    oninput={(e) => engine.setCameraHeight(Number(e.currentTarget.value))}
  />
  <button type="button" data-testid="descer" title="Descer a vista" aria-label="Descer a vista" onclick={() => engine.setCameraHeight(height - STEP)}>▼</button>
  <span class="end">Pés</span>
  <button type="button" class="reset" data-testid="recentrar" title="Voltar à vista inicial" onclick={() => engine.resetView()}>Recentrar</button>
</div>

<style>
  .height {
    position: fixed;
    left: 344px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 10px 8px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 10px;
    font-size: 12px;
  }
  .end {
    color: var(--texto-suave);
  }
  input {
    /* controle vertical: o topo é o valor máximo (a cabeça) */
    writing-mode: vertical-lr;
    direction: rtl;
    width: 22px;
    height: 180px;
    margin: 0;
    accent-color: var(--destaque);
    cursor: pointer;
  }
  button {
    background: transparent;
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 6px;
    padding: 2px 8px;
    font: inherit;
    cursor: pointer;
  }
  button:hover {
    border-color: var(--destaque);
  }
  .reset {
    margin-top: 4px;
  }
</style>
