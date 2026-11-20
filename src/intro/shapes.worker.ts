// Gera e converte as formas da abertura fora do fio principal, para a animação não engasgar.
import { seeded } from './random.ts';
import { expandPoints, FIGURE_OPTS, sampleImage } from './sampling.ts';
import { disco, estrela, nuvem, poeira, remanescente, terra } from './shapes-procedural.ts';
import type { ShapeId } from './timeline.ts';

export interface ShapeRequest {
  id: number;
  shape: ShapeId;
  count: number;
  /** Endereço absoluto da pasta dos arquivos (termina em '/'). */
  baseUrl: string;
  /** Corpo que o atlas vai mostrar: a figura humana é a dele. */
  body?: 'm' | 'f';
  /** Imagem já decodificada no fio principal (quando o worker não tem OffscreenCanvas). */
  image?: { lum: Float32Array; w: number; h: number };
}
export type ShapeReply = { id: number; points: Float32Array } | { id: number; error: string } | { id: number; decodeOnMain: true };

type Figure = keyof typeof FIGURE_OPTS;
const isFigure = (s: ShapeId): s is Figure => s in FIGURE_OPTS;
/** Semente própria de cada forma: o mesmo visitante vê sempre a mesma figura. */
const SEED: Record<ShapeId, number> = { nuvem: 11, estrela: 23, remanescente: 31, disco: 41, terra: 53, celula: 61, peixe: 67, tetrapode: 71, mamifero: 73, ancestral: 79, humano: 83, 'poeira-humano': 6 };

async function buscar(url: string): Promise<Response> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`falha ao baixar ${url} (${res.status})`);
  return res;
}

async function decodificar(url: string): Promise<{ lum: Float32Array; w: number; h: number } | null> {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return null;
  const bmp = await createImageBitmap(await (await buscar(url)).blob());
  const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(bmp, 0, 0);
  const { data } = ctx.getImageData(0, 0, bmp.width, bmp.height);
  const lum = new Float32Array(bmp.width * bmp.height);
  for (let i = 0; i < lum.length; i++) lum[i] = data[i * 4]! / 255; // imagem em tons de cinza: basta o canal vermelho
  return { lum, w: bmp.width, h: bmp.height };
}

async function humano(count: number, baseUrl: string, body: 'm' | 'f'): Promise<Float32Array> {
  type Caixa = { count: number; min: number[]; max: number[] };
  const manifest = (await (await buscar(baseUrl + 'manifest.json')).json()) as { humano: Caixa; humanoF?: Caixa };
  // arquivos gerados antes de existir o corpo feminino só têm a figura masculina
  const feminino = body === 'f' && !!manifest.humanoF;
  const q = new Uint16Array(await (await buscar(baseUrl + (feminino ? 'humano-f.bin' : 'humano.bin'))).arrayBuffer());
  const { count: n, min, max } = feminino ? manifest.humanoF! : manifest.humano;
  const rand = seeded(SEED.humano);
  const pts = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) pts[i * 4 + k] = min[k]! + (q[i * 3 + k]! / 65535) * (max[k]! - min[k]!);
    // sem reforço pela normal da pele: ele acendia as emendas dos retalhos. O contorno brilha sozinho.
    pts[i * 4 + 3] = 0.45 + 0.55 * rand() ** 2;
  }
  return expandPoints(pts, count, 0.002, SEED.humano + 1);
}

async function make(req: ShapeRequest): Promise<Float32Array | null> {
  const { shape, count, baseUrl } = req;
  if (isFigure(shape)) {
    const img = req.image ?? (await decodificar(`${baseUrl}${shape}.png`));
    if (!img) return null; // sem OffscreenCanvas aqui: o fio principal decodifica e pede de novo
    return sampleImage(img.lum, img.w, img.h, count, FIGURE_OPTS[shape], SEED[shape]);
  }
  switch (shape) {
    case 'nuvem':
      return nuvem(count, SEED.nuvem);
    case 'estrela':
      return estrela(count, SEED.estrela);
    case 'remanescente':
      return remanescente(count, SEED.remanescente);
    case 'disco':
      return disco(count, SEED.disco);
    case 'terra':
      return terra(count, SEED.terra);
    case 'poeira-humano':
      return poeira(0, 0.87, 1.5, 0.7, count, SEED['poeira-humano']);
    case 'humano':
      return humano(count, baseUrl, req.body ?? 'm');
  }
}

const ctx = self as unknown as { onmessage: ((e: MessageEvent<ShapeRequest>) => void) | null; postMessage(msg: ShapeReply, transfer?: Transferable[]): void };
ctx.onmessage = (e) => {
  const req = e.data;
  make(req).then(
    (points) => (points ? ctx.postMessage({ id: req.id, points }, [points.buffer]) : ctx.postMessage({ id: req.id, decodeOnMain: true })),
    (err: unknown) => ctx.postMessage({ id: req.id, error: err instanceof Error ? err.message : String(err) }),
  );
};
