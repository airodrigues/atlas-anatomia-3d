// Página de desenvolvimento da abertura (fase 1): toca a sequência inteira, sem o atlas.
// Parâmetros: ?webgl · ?t=<segundos> · ?pausa · ?n=<partículas>
import { PALETTE } from '../palette.ts';
import { createParticleStage } from '../particles.ts';
import { createShapeStore } from '../shape-store.ts';
import { DURATION, frameAt, SEGMENTS } from '../timeline.ts';

const q = new URLSearchParams(location.search);
document.body.style.background = PALETTE.preTela.fundo;
document.body.style.color = PALETTE.texto.noEscuro;

const canvas = document.getElementById('tela') as HTMLCanvasElement;
const leitura = document.getElementById('leitura')!;
const store = createShapeStore(600_000);
const stage = await createParticleStage(canvas, store, { forceWebGL: q.has('webgl'), ...(q.has('n') ? { count: Number(q.get('n')) } : {}) });
// todas as formas começam a ser preparadas em segundo plano, na ordem em que aparecem
store.prefetch(['nuvem', ...SEGMENTS.map((s) => s.to)]);

let t = Math.min(DURATION, Math.max(0, Number(q.get('t') ?? 0)));
let playing = !q.has('pausa');
let last = performance.now();

await stage.draw(frameAt(t), t);
await stage.warmUp();

const loop = (): void => {
  const now = performance.now();
  const dt = Math.min(100, now - last) / 1000;
  last = now;
  if (playing) {
    t += dt;
    if (t > DURATION) t = 0;
    stage.tryDraw(frameAt(t), t);
  }
  const s = stage.stats();
  leitura.textContent = `${stage.backend} · ${frameAt(t).act} · ${t.toFixed(1)} s · ${(stage.count / 1000).toFixed(0)} mil · média ${s.avgMs.toFixed(1)} ms · pior ${s.worstMs.toFixed(0)} ms`;
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

declare global {
  interface Window {
    __intro?: {
      ready: boolean;
      seek(t: number): Promise<void>;
      play(): void;
      pause(): void;
      info(): { backend: string; t: number; act: string; count: number; avgMs: number; worstMs: number };
    };
  }
}
window.__intro = {
  ready: true,
  /** Pausa e desenha exatamente o instante pedido. */
  seek: async (x) => {
    playing = false;
    t = Math.min(DURATION, Math.max(0, x));
    stage.resize();
    await stage.draw(frameAt(t), t);
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  },
  play: () => {
    last = performance.now();
    playing = true;
  },
  pause: () => {
    playing = false;
  },
  info: () => {
    const s = stage.stats();
    return { backend: stage.backend, t: +t.toFixed(2), act: frameAt(t).act, count: stage.count, avgMs: +s.avgMs.toFixed(2), worstMs: Math.round(s.worstMs) };
  },
};
