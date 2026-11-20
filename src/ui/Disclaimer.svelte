<script lang="ts">
  import { onMount } from 'svelte';
  import { AVISO_KEY, AVISO_VERSION } from './names';

  // Aviso geral: aparece na primeira visita e fica acessível pelo rodapé.
  // Público: leigos, crianças e adolescentes — frases curtas, sem termos técnicos.
  let open = $state(false);
  /** Na primeira visita só o botão fecha; reaberto pelo rodapé, clicar fora também fecha. */
  let first = $state(false);
  let okButton: HTMLButtonElement | undefined = $state();

  const seen = (): boolean => {
    try {
      return localStorage.getItem(AVISO_KEY) === AVISO_VERSION;
    } catch {
      return false; // sem armazenamento (janela privada): o aviso aparece a cada visita
    }
  };

  onMount(() => {
    if (!seen()) {
      first = true;
      open = true;
    }
  });

  $effect(() => {
    if (open) okButton?.focus();
  });

  function close(): void {
    open = false;
    first = false;
    try {
      localStorage.setItem(AVISO_KEY, AVISO_VERSION);
    } catch {
      // sem armazenamento: só não é lembrado
    }
  }
</script>

<button type="button" class="link" onclick={() => (open = true)}>Ler o aviso</button>

{#if open}
  <div class="backdrop" role="presentation" onclick={() => !first && close()}></div>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="aviso-titulo" data-testid="aviso-geral">
    <h2 id="aviso-titulo">Antes de explorar</h2>
    <p>Este atlas é para aprender sobre o corpo humano. Passe o mouse, clique nas partes e explore à vontade.</p>
    <ul>
      <li>As informações são gerais e resumidas. Cada pessoa é diferente.</li>
      <li>O atlas não serve para descobrir se alguém está doente nem para decidir o que fazer. Para isso, é preciso conversar com um médico ou outro profissional de saúde.</li>
      <li>Quando uma ficha diz "É uma emergência", é para procurar ajuda na hora. Se ela não diz, isso não quer dizer que não seja urgente.</li>
      <li>Os textos e os nomes ainda não foram revisados por um profissional de saúde.</li>
    </ul>
    <p class="help">Se você ou alguém perto de você estiver passando mal, avise um adulto e ligue para o SAMU: 192.</p>
    <button type="button" bind:this={okButton} onclick={close}>Entendi</button>
  </div>
{/if}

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
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgb(0 0 0 / 0.5);
    pointer-events: auto;
  }
  .dialog {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(520px, 92vw);
    max-height: 92vh;
    overflow-y: auto;
    box-sizing: border-box;
    padding: 20px 22px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 12px;
    font-size: 15px;
    line-height: 1.45;
    pointer-events: auto;
  }
  h2 {
    margin: 0 0 8px;
    font-size: 20px;
  }
  p {
    margin: 0 0 8px;
  }
  ul {
    margin: 0 0 10px;
    padding-left: 20px;
  }
  li {
    margin-bottom: 6px;
  }
  .help {
    font-weight: 600;
  }
  .dialog button {
    margin-top: 6px;
    padding: 8px 22px;
    background: var(--destaque);
    color: var(--painel);
    border: 1px solid var(--destaque);
    border-radius: 8px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
</style>
