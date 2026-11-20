<script lang="ts">
  import { AVISO } from './names';

  let open = $state(false);
</script>

<button type="button" class="link" onclick={() => (open = true)}>Créditos</button>

{#if open}
  <div class="backdrop" role="presentation" onclick={() => (open = false)}></div>
  <div class="dialog" role="dialog" aria-label="Créditos e licenças" data-testid="creditos">
    <h2>Créditos e licenças</h2>
    <h3>Modelos 3D</h3>
    <ul>
      <li>BodyParts3D, The Database Center for Life Science — CC BY-SA 2.1 Japan</li>
      <li>Z-Anatomy, The open source atlas of anatomy — CC BY-SA 4.0</li>
      <li>
        Órgãos do corpo feminino (útero, ovários, tubas uterinas e mamas): HRA 3D Reference Object Library, HuBMAP Consortium, a partir do Visible
        Human Female — CC BY 4.0. Alterados para este atlas: encaixados no corpo-base, simplificados e, nas mamas, remodelados para assentar no tórax.
      </li>
    </ul>
    <p>No corpo feminino, a pele da região genital e a uretra foram geradas para este atlas (formas aproximadas). Os modelos convertidos são distribuídos sob a mesma licença. A orelha interna vem de "Anatomy of the Inner Ear" (University of Dundee, CC BY-NC-SA 4.0, uso não comercial).</p>
    <h3>Textos</h3>
    <ul>
      <li>Fichas (função, problemas comuns e sintomas): escritas para este atlas, ainda não revisadas por profissional de saúde.</li>
      <li>Nomes das peças em português: traduzidos para este atlas a partir dos nomes técnicos em inglês do Z-Anatomy, ainda não revisados por especialista. O nome em inglês aparece junto para conferência.</li>
      <li>Descrições automáticas: Wikipédia, CC BY-SA, via Z-Anatomy, com tradução automática.</li>
    </ul>
    <h3>Abertura</h3>
    <ul>
      <li>
        A abertura é uma encenação: conta em cerca de um minuto uma história de bilhões de anos. As datas são aproximadas e muita coisa foi
        simplificada. Por exemplo: foram muitas gerações de estrelas, não uma só, e os animais mostrados são representações, não espécies exatas.
      </li>
      <li>As figuras da célula e dos animais foram geradas por inteligência artificial para este atlas. A figura humana é feita a partir da pele do modelo do atlas.</li>
      <li>Música: "Mountains Form in Fire", gerada por inteligência artificial para este atlas.</li>
    </ul>
    <p class="warn">{AVISO}</p>
    <button type="button" onclick={() => (open = false)}>Fechar</button>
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
    background: rgb(0 0 0 / 0.45);
    pointer-events: auto;
  }
  .dialog {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(560px, 90vw);
    /* a lista cresceu: em janelas baixas ela rola por dentro, em vez de sair da tela */
    max-height: 92vh;
    overflow-y: auto;
    box-sizing: border-box;
    padding: 18px 20px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 12px;
    font-size: 14px;
    line-height: 1.45;
    pointer-events: auto;
  }
  h2 {
    margin: 0 0 8px;
    font-size: 18px;
  }
  h3 {
    margin: 12px 0 4px;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--destaque);
  }
  ul {
    margin: 0;
    padding-left: 18px;
  }
  .warn {
    font-weight: 600;
  }
  .dialog button {
    margin-top: 10px;
    padding: 6px 14px;
    background: transparent;
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 6px;
    font: inherit;
    cursor: pointer;
  }
</style>
