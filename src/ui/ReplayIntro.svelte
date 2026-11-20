<script lang="ts">
  // Atalho do rodapé para assistir de novo à abertura completa (quem volta ao site vê só o trecho final).
  let { onReplay }: { onReplay: () => void } = $props();
</script>

<button type="button" class="link" data-testid="rever-abertura" onclick={onReplay} title="Assistir de novo à abertura completa">Rever a abertura</button>

<style>
  .link {
    background: transparent;
    border: 0;
    padding: 0;
    color: var(--destaque);
    font: inherit;
    text-decoration: underline;
    cursor: pointer;
    pointer-events: auto;
  }
</style>
