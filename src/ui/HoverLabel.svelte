<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';
  import type { Structure } from '../../tools/pipeline/types';
  import { LAYER_LABELS } from '../engine/tissue-colors';

  // Rótulo provisório: a caixa de informação completa (função, principal risco) vem no Plano 4.
  let { engine }: { engine: Engine } = $props();
  let hovered: Structure | null = $state(null);
  let x = $state(0);
  let y = $state(0);

  const side = (s: Structure) => (s.side === 'l' ? ' (esquerdo)' : s.side === 'r' ? ' (direito)' : '');

  onMount(() => {
    const off = engine.onHover((s) => (hovered = s));
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
    };
    window.addEventListener('pointermove', move);
    return () => {
      off();
      window.removeEventListener('pointermove', move);
    };
  });
</script>

{#if hovered}
  <div class="label" data-testid="hover-label" style:left="{Math.min(x + 18, window.innerWidth - 280)}px" style:top="{Math.min(y + 18, window.innerHeight - 70)}px">
    <strong>{hovered.display}{side(hovered)}</strong>
    <span>{LAYER_LABELS[hovered.layer]}</span>
  </div>
{/if}

<style>
  .label {
    position: fixed;
    pointer-events: none;
    padding: 8px 12px;
    max-width: 260px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 14px;
  }
  span {
    font-size: 12px;
    color: var(--texto-suave);
  }
</style>
