<script lang="ts" module>
  /** O que a abertura precisa do atlas. */
  export interface AtlasHandle {
    /** Resolve quando os blocos das camadas iniciais chegaram. */
    whenLoaded(): Promise<void>;
    /** Desenha quadros de aquecimento escondido. Resolve quando o atlas está fluido. */
    warmUp(): Promise<void>;
    /** Liga ou desliga o desenho do atlas. */
    setRendering(on: boolean): void;
    /** Volta à vista inicial, sem animação. */
    resetView(): void;
    readonly theme: 'claro' | 'escuro';
  }
  export type IntroState = 'pre-tela' | 'tocando' | 'esperando-atlas' | 'clarao' | 'fim';
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { markSeen } from './intro-state.ts';
  import { cssRgba, PALETTE } from './palette.ts';
  import { createParticleStage, type ParticleStage } from './particles.ts';
  import { createShapeStore, type ShapeStore } from './shape-store.ts';
  import { createSoundtrack, trackGain, type Soundtrack } from './soundtrack.ts';
  import { DURATION, FLASH_RISE, FLASH_START, frameAt, HANDOFF, SEGMENTS, SHORT_FORM, shortFrameAt, type Frame, type ShapeId } from './timeline.ts';

  interface Props {
    mode: 'completa' | 'curta';
    /** Rejeita se o atlas falhar ao iniciar. */
    atlas: Promise<AtlasHandle>;
    forceWebGL?: boolean;
    /** Chamado quando o atlas começa a aparecer por trás do clarão: hora de mostrar a interface dele. */
    onReveal?: () => void;
    /** Chamado uma única vez, quando o atlas já está visível e a abertura pode ser desmontada. */
    onDone: () => void;
    /** Corpo que o atlas vai mostrar: a figura humana do final é a dele. */
    body?: 'm' | 'f';
    /** Só para desenvolvimento e testes. */
    store?: ShapeStore;
    count?: number;
    startAt?: number;
    startPaused?: boolean;
    /** Tempo máximo de pré-tela esperando o atlas (ms). */
    atlasCapMs?: number;
    /** Arquivo da trilha sonora. Se não existir, o botão "Ativar som" não aparece. */
    musicUrl?: string;
  }
  let { mode, atlas, forceWebGL = false, onReveal, onDone, body = 'm', store: injectedStore, count, startAt = 0, startPaused = false, atlasCapMs = 8000, musicUrl = `${import.meta.env.BASE_URL}intro/musica.mp3` }: Props = $props();

  /** Quanto a figura humana fica parada antes do clarão, na versão curta (s). */
  const SHORT_HOLD = 0.6;
  /** Tempo para o claro recuar e mostrar o atlas (ms), por tema. */
  const REVEAL_MS = { claro: 1600, escuro: 800 } as const;

  let canvas: HTMLCanvasElement;
  let phase: IntroState = $state('pre-tela');
  let counter = $state('');
  let counter2 = $state('');
  let caption = $state('');
  let textOpacity = $state(0);
  let lateral = $state(false);
  let onLight = $state(false);
  // A camada do clarão existe desde o começo, com um degradê transparente: criada só na hora do clarão, ela custava
  // um quadro de 54 ms (medido) bem no instante em que a figura começa a brilhar.
  const FLASH_OFF = `opacity: 1; background: radial-gradient(circle at 50% 44%, ${cssRgba(PALETTE.clarao.centro, 0)} 0%, ${cssRgba(PALETTE.clarao.meio, 0)} 4vmax, ${cssRgba(PALETTE.clarao.borda, 0)} 7vmax)`;
  let flashStyle = $state(FLASH_OFF);
  let canvasHidden = $state(false);
  let gone = $state(false);
  /** A pré-tela fica na tela enquanto `phase` é 'pre-tela' e mais um instante, dissolvendo. */
  let preVisible = $state(true);
  let preFading = $state(false);
  $effect(() => {
    if (phase === 'pre-tela' || preFading) return;
    preFading = true;
    const id = setTimeout(() => (preVisible = false), 900);
    return () => clearTimeout(id);
  });

  const vars = [
    `--fundo: ${PALETTE.preTela.fundo}`,
    `--ponto: ${PALETTE.preTela.ponto}`,
    `--halo: ${PALETTE.preTela.halo}`,
    `--texto-escuro: ${PALETTE.texto.noEscuro}`,
    `--texto-claro: ${PALETTE.texto.noClaro}`,
    `--sombra-escuro: ${PALETTE.texto.sombraNoEscuro}`,
    `--sombra-claro: ${PALETTE.texto.sombraNoClaro}`,
    `--botao: ${PALETTE.botao.fundo}`,
    `--botao-borda: ${PALETTE.botao.borda}`,
  ].join('; ');

  let skip: () => void = () => {};
  /** A trilha carregou e a sequência completa está na tela: o botão de som aparece. */
  let soundOffered = $state(false);
  let soundOn = $state(false);
  let toggleSound: () => void = () => {};

  onMount(() => {
    let disposed = false;
    let stage: ParticleStage | null = null;
    let handle: AtlasHandle | null = null;
    let atlasReady = false;
    let doneCount = 0;
    let short = mode === 'curta';
    /** Relógio da sequência completa e da versão curta (s). */
    let t = Math.min(DURATION, Math.max(0, startAt));
    let ts = 0;
    let flashAt: number | null = null;
    let playing = false;
    let manual = false; // posicionado por seek(): o fluxo automático fica parado até play()
    let hidden = document.visibilityState !== 'visible';
    let last = performance.now();
    let raf = 0;
    const store = injectedStore ?? createShapeStore(600_000, undefined, body);
    // a trilha só existe na sequência completa; a versão curta (2–3 s) é muda
    let sound: Soundtrack | null = short ? null : createSoundtrack(musicUrl);
    sound?.available.then((ok) => {
      if (ok && !disposed && !short && phase !== 'fim') soundOffered = true;
    });
    toggleSound = () => {
      if (sound) soundOn = sound.toggle();
    };
    /** A música sai de cena (clarão, "Pular" ou falha). */
    const endSound = (ms: number): void => {
      sound?.fadeOut(ms);
      soundOffered = false;
      soundOn = false;
    };

    const done = (): void => {
      if (doneCount) return;
      doneCount++;
      phase = 'fim';
      hook.ready = true; // quem espera pelo gancho não fica preso quando a abertura desiste cedo
      playing = false;
      markSeen();
      endSound(300);
      stage?.dispose();
      stage = null;
      if (!injectedStore) store.dispose();
      onDone();
    };
    /** Algo deu errado na abertura (ou no atlas): ela sai da frente sem cerimônia. */
    const abort = (): void => {
      if (disposed || phase === 'fim') return;
      gone = true;
      try {
        handle?.setRendering(true);
      } catch {
        // o atlas já está com problema: a mensagem dele aparece quando a abertura sair
      }
      done();
    };

    const setText = (f: Frame, opacity: number): void => {
      if (counter !== f.counter) counter = f.counter;
      if (counter2 !== f.counter2) counter2 = f.counter2;
      if (caption !== f.caption) caption = f.caption;
      // com a figura humana na tela, o texto vai para o lado, para não cobrir as pernas dela
      const lado = f.to === 'humano';
      if (lateral !== lado) lateral = lado;
      const claro = f.flash > 0.5;
      if (onLight !== claro) onLight = claro;
      textOpacity = opacity;
    };
    const setFlash = (f: number): void => {
      if (f <= 0) {
        if (flashStyle !== FLASH_OFF) flashStyle = FLASH_OFF;
        return;
      }
      // nasce no peito da figura e cresce até cobrir a tela
      const s = f * f * (3 - 2 * f);
      const raio = 6 + 150 * s;
      const c = PALETTE.clarao;
      flashStyle = `opacity: 1; background: radial-gradient(circle at 50% 44%, ${cssRgba(c.centro, s)} 0%, ${cssRgba(c.meio, s * Math.min(1, s * 1.4))} ${(raio * 0.55).toFixed(1)}vmax, ${cssRgba(c.borda, s * s * s)} ${raio.toFixed(1)}vmax)`;
    };

    /** O atlas assume por trás do claro, e o claro recua. */
    const handoff = (): void => {
      if (phase === 'fim' || canvasHidden) return;
      canvasHidden = true;
      playing = false;
      const h = handle;
      if (h) {
        h.resetView();
        h.setRendering(true);
      }
      const ms = REVEAL_MS[h?.theme ?? 'claro'];
      endSound(ms);
      onReveal?.();
      const c = PALETTE.clarao;
      flashStyle = `opacity: 0; background: ${cssRgba(c.meio, 1)}; transition: opacity ${ms}ms ease-out`;
      textOpacity = 0;
      setTimeout(() => {
        if (!disposed) {
          gone = true;
          done();
        }
      }, ms);
    };

    const frameNow = (): { f: Frame; time: number } => (short ? { f: shortFrameAt(ts, flashAt), time: ts } : { f: frameAt(t), time: t });

    const tick = (): void => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      // a música acompanha o relógio da sequência completa e para junto com ela; o acorde final dela soa no clarão
      if (!short) sound?.sync(t, playing && !hidden && phase !== 'pre-tela', trackGain(t));
      if (!stage || !playing || hidden) return;
      const { f, time } = frameNow();
      // se as formas do trecho ainda não chegaram, o relógio espera
      if (!stage.tryDraw(f, time)) return;
      setFlash(f.flash);
      if (short) {
        setText(f, Math.min(1, ts / 0.8));
        ts += dt;
        if (flashAt === null && ts >= SHORT_FORM + SHORT_HOLD) {
          if (atlasReady) flashAt = ts;
          else if (phase !== 'esperando-atlas') phase = 'esperando-atlas';
        }
        if (flashAt !== null) {
          if (phase !== 'clarao') phase = 'clarao';
          if (ts >= flashAt + FLASH_RISE) handoff();
        }
      } else {
        setText(f, Math.min(1, Math.max(0, (t - 0.6) / 1.4)));
        if (t >= FLASH_START && !atlasReady) {
          t = FLASH_START; // a figura respira até o atlas ficar pronto
          if (phase !== 'esperando-atlas') phase = 'esperando-atlas';
          ts += dt; // mantém o pulso andando
          return;
        }
        t += dt;
        if (t >= FLASH_START && phase !== 'clarao') phase = 'clarao';
        else if (t < FLASH_START && phase !== 'tocando') phase = 'tocando';
        if (t >= HANDOFF) handoff();
      }
    };

    skip = () => {
      if (phase === 'clarao' || phase === 'fim' || short) return;
      short = true;
      endSound(500);
      manual = false;
      ts = 0;
      flashAt = null;
      if (phase !== 'pre-tela') {
        phase = 'tocando';
        playing = true;
      }
    };

    const onVisibility = (): void => {
      hidden = document.visibilityState !== 'visible';
      last = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const hook = {
      ready: false,
      /** Pausa e desenha exatamente o instante pedido da sequência completa. */
      seek: async (x: number): Promise<void> => {
        if (!stage) return;
        manual = true;
        playing = false;
        short = false;
        preVisible = false; // salto direto para um instante: a pré-tela some na hora, sem dissolver
        t = Math.min(DURATION, Math.max(0, x));
        if (phase !== 'fim') phase = 'tocando';
        const f = frameAt(t);
        stage.resize();
        await stage.draw(f, t);
        setText(f, 1);
        setFlash(f.flash);
        await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      },
      play: (): void => {
        if (phase === 'fim') return;
        manual = false;
        if (phase === 'pre-tela') phase = 'tocando';
        last = performance.now();
        playing = true;
      },
      pause: (): void => {
        playing = false;
      },
      info: () => {
        const s = stage?.stats() ?? { avgMs: 0, worstMs: 0, frames: 0 };
        return { backend: stage?.backend ?? '', t: +(short ? ts : t).toFixed(2), act: frameNow().f.act, count: stage?.count ?? 0, avgMs: +s.avgMs.toFixed(2), worstMs: Math.round(s.worstMs) };
      },
      state: (): IntroState => phase,
      sound: () => sound?.info() ?? null,
      doneCount: (): number => doneCount,
    };
    (window as unknown as { __intro?: typeof hook }).__intro = hook;

    (async () => {
      const all: ShapeId[] = ['poeira-humano', 'humano', 'nuvem', ...SEGMENTS.map((s) => s.to)];
      const needed: ShapeId[] = short ? ['poeira-humano', 'humano'] : all;
      // uma forma que falha derruba a abertura inteira: melhor entregar o atlas do que travar
      const shapes = Promise.all(needed.map((id) => store.get(id)));
      shapes.catch(() => {});
      atlas
        .then(async (h) => {
          handle = h;
          await h.whenLoaded();
          await h.warmUp();
          atlasReady = true;
        })
        .catch(abort);

      stage = await createParticleStage(canvas, store, { forceWebGL, ...(count ? { count } : {}) });
      if (disposed || doneCount) return stage.dispose();
      const first = frameNow().f;
      await Promise.all([store.get(first.from), store.get(first.to)]);
      await stage.draw(first, short ? ts : t);
      await stage.warmUp();
      hook.ready = true;
      // a pré-tela dura só o necessário: a abertura pronta e o atlas aquecido (ou o teto de espera)
      const cap = new Promise<void>((r) => setTimeout(r, atlasCapMs));
      const warm = new Promise<void>((r) => {
        const check = (): void => (atlasReady || disposed || phase === 'fim' ? r() : void setTimeout(check, 50));
        check();
      });
      await Promise.race([warm, cap]);
      if (short) await shapes;
      if (disposed || phase !== 'pre-tela' || manual) return;
      phase = 'tocando';
      last = performance.now();
      playing = !startPaused;
    })().catch(abort);

    raf = requestAnimationFrame(tick);


    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      stage?.dispose();
      sound?.dispose();
      sound = null;
      if (!injectedStore) store.dispose();
      delete (window as unknown as { __intro?: typeof hook }).__intro;
    };
  });
</script>

<div class="abertura" class:sumiu={gone} style={vars}>
  <canvas bind:this={canvas} class:escondida={canvasHidden}></canvas>
  <div class="clarao" style={flashStyle}></div>
  <div class="texto" class:lateral class:no-claro={onLight} style="opacity: {textOpacity}">
    <div class="contador">{counter}</div>
    <div class="contador2">{counter2}</div>
    <div class="legenda">{caption}</div>
  </div>
  {#if preVisible}
    <div class="pre-tela" class:saindo={preFading}>
      <div class="ponto"></div>
      <div class="nome">Atlas Anatomia 3D</div>
    </div>
  {/if}
  {#if phase !== 'clarao' && phase !== 'fim'}
    <button class="pular" onclick={() => skip()}>Pular</button>
    {#if soundOffered}
      <button class="som" aria-pressed={soundOn} onclick={() => toggleSound()}>{soundOn ? 'Desativar som' : 'Ativar som'}</button>
    {/if}
  {/if}
</div>

<style>
  .abertura {
    position: fixed;
    inset: 0;
    z-index: 10;
    font-family: system-ui, sans-serif;
    color: var(--texto-escuro);
  }
  .abertura.sumiu {
    display: none;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  canvas.escondida {
    visibility: hidden;
  }
  .clarao {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .texto {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 8vh;
    text-align: center;
    pointer-events: none;
    text-shadow: 0 1px 12px var(--sombra-escuro);
    transition: color 0.4s;
  }
  /* com a figura humana no centro, o texto fica ao lado dela */
  .texto.lateral {
    left: 7vw;
    right: auto;
    bottom: auto;
    top: 50%;
    transform: translateY(-50%);
    text-align: left;
    max-width: 26vw;
    animation: aparecer 0.9s ease-out;
  }
  .texto.no-claro {
    color: var(--texto-claro);
    text-shadow: 0 1px 10px var(--sombra-claro);
  }
  .contador {
    font-size: clamp(22px, 2.6vw, 44px);
    font-weight: 300;
    letter-spacing: 0.04em;
    font-variant-numeric: tabular-nums;
  }
  .contador2 {
    font-size: clamp(13px, 1.1vw, 18px);
    opacity: 0.75;
    margin-top: 4px;
    min-height: 1.3em;
    font-variant-numeric: tabular-nums;
  }
  .legenda {
    font-size: clamp(15px, 1.35vw, 22px);
    opacity: 0.9;
    margin-top: 14px;
  }
  .pre-tela {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 28px;
    background: var(--fundo);
    transition: opacity 0.9s ease-out;
  }
  /* o ponto se abre na nuvem: a pré-tela se dissolve sobre a animação que já começou */
  .pre-tela.saindo {
    opacity: 0;
    pointer-events: none;
  }
  .ponto {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--ponto);
    box-shadow: 0 0 24px 8px var(--halo);
    animation: batimento 1.3s ease-in-out infinite;
  }
  .nome {
    font-size: clamp(14px, 1.2vw, 18px);
    letter-spacing: 0.28em;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .pular,
  .som {
    position: absolute;
    right: 24px;
    bottom: 24px;
    padding: 6px 14px;
    font: inherit;
    font-size: 13px;
    color: inherit;
    background: var(--botao);
    border: 1px solid var(--botao-borda);
    border-radius: 6px;
    cursor: pointer;
    opacity: 0.75;
  }
  .pular:hover,
  .som:hover {
    opacity: 1;
  }
  /* o botão de som fica à esquerda do "Pular" */
  .som {
    right: 96px;
  }
  @keyframes batimento {
    0%, 100% { transform: scale(1); opacity: 0.75; }
    12% { transform: scale(1.7); opacity: 1; }
    24% { transform: scale(1.05); opacity: 0.8; }
    36% { transform: scale(1.45); opacity: 1; }
  }
  @keyframes aparecer {
    from { opacity: 0; }
    to { opacity: 1; }
  }
</style>
