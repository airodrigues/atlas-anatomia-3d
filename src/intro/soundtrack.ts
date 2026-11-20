/**
 * Trilha sonora da abertura. O navegador só deixa tocar som depois de um gesto da pessoa (clique, toque ou tecla),
 * então a trilha começa desligada e quem liga é o botão "Ativar som". Se o arquivo não existir ou não carregar,
 * `available` resolve com false e o botão nem aparece.
 */
export interface Soundtrack {
  /** true quando o arquivo carregou e dá para tocar. */
  readonly available: Promise<boolean>;
  readonly on: boolean;
  /** Liga ou desliga. Precisa ser chamado dentro do gesto da pessoa. Devolve o novo estado. */
  toggle(): boolean;
  /** Chamado a cada quadro: mantém a música no mesmo instante da animação. `gain` 0–1 abaixa o volume (clarão). */
  sync(time: number, playing: boolean, gain?: number): void;
  /** Abaixa o volume até zero e para. Depois disso a trilha não volta. */
  fadeOut(ms: number): void;
  /** Para testes: instante da música, se está parada e o volume. */
  info(): { on: boolean; time: number; paused: boolean; volume: number };
  dispose(): void;
}

/** Volume da trilha com o som ligado. */
const VOLUME = 0.8;
/** Tempo para o volume subir ao ligar (s). */
const FADE_IN = 0.6;
/** Diferença tolerada entre a música e a animação antes de reposicionar (s). */
const DRIFT = 0.35;

export function createSoundtrack(url: string): Soundtrack {
  const audio = new Audio();
  audio.preload = 'metadata'; // quem não liga o som não baixa a música inteira
  let on = false;
  let ended = false; // fadeOut() já foi chamado
  let level = 0; // 0–1: sobe ao ligar, desce ao desligar
  let last = performance.now();
  let fadeTimer = 0;

  const available = new Promise<boolean>((resolve) => {
    audio.addEventListener('loadedmetadata', () => resolve(true), { once: true });
    audio.addEventListener('error', () => resolve(false), { once: true });
  });
  audio.src = url;

  return {
    available,
    get on() {
      return on;
    },
    toggle() {
      if (ended) return false;
      on = !on;
      if (on) {
        // tocar dentro do gesto destrava o áudio; sync() acerta o instante logo em seguida
        audio.volume = 0;
        audio.play().catch(() => {
          on = false;
        });
      }
      return on;
    },
    sync(time, playing, gain = 1) {
      if (ended) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      level = Math.min(1, Math.max(0, level + (on ? dt : -dt) / FADE_IN));
      audio.volume = VOLUME * level * Math.min(1, Math.max(0, gain));
      const tocar = playing && (on || level > 0);
      if (!tocar) {
        if (!audio.paused) audio.pause();
        return;
      }
      if (Math.abs(audio.currentTime - time) > DRIFT && time < (audio.duration || Infinity)) audio.currentTime = time;
      if (audio.paused) audio.play().catch(() => {});
    },
    fadeOut(ms) {
      if (ended) return;
      ended = true;
      on = false;
      const v0 = audio.volume;
      const t0 = performance.now();
      fadeTimer = window.setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / Math.max(1, ms));
        audio.volume = v0 * (1 - k);
        if (k >= 1) {
          clearInterval(fadeTimer);
          audio.pause();
        }
      }, 30);
    },
    info: () => ({ on, time: +audio.currentTime.toFixed(2), paused: audio.paused, volume: +audio.volume.toFixed(2) }),
    dispose() {
      clearInterval(fadeTimer);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    },
  };
}
