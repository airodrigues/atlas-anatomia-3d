import type { ShapeReply, ShapeRequest } from './shapes.worker.ts';
import type { ShapeId } from './timeline.ts';

/**
 * Armazém das formas da abertura. Cada forma é gerada (ou baixada e convertida) uma única vez, num worker,
 * e fica guardada em memória. Só é baixado o que alguém pede: quem volta ao site pede apenas a figura humana.
 */
export interface ShapeStore {
  /** Devolve a forma com `count` pontos; gera ou baixa na primeira vez. Rejeita se o arquivo falhar. */
  get(id: ShapeId): Promise<Float32Array>;
  /** Começa a preparar em segundo plano, sem esperar. */
  prefetch(ids: readonly ShapeId[]): void;
  dispose(): void;
}

/** Decodifica a imagem no fio principal (reserva para navegadores sem OffscreenCanvas em worker). */
async function decodeOnMain(url: string): Promise<{ lum: Float32Array; w: number; h: number }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`falha ao baixar ${url} (${res.status})`);
  const bmp = await createImageBitmap(await res.blob());
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('não foi possível decodificar a imagem da figura');
  ctx.drawImage(bmp, 0, 0);
  const { data } = ctx.getImageData(0, 0, bmp.width, bmp.height);
  const lum = new Float32Array(bmp.width * bmp.height);
  for (let i = 0; i < lum.length; i++) lum[i] = data[i * 4]! / 255;
  return { lum, w: bmp.width, h: bmp.height };
}

export function createShapeStore(count: number, baseUrl = '/intro/', body: 'm' | 'f' = 'm'): ShapeStore {
  const base = new URL(baseUrl, location.href).href;
  const cache = new Map<ShapeId, Promise<Float32Array>>();
  const pending = new Map<number, { shape: ShapeId; resolve: (p: Float32Array) => void; reject: (e: Error) => void }>();
  let worker: Worker | null = null;
  let nextId = 1;
  let disposed = false;

  const post = (req: ShapeRequest, transfer: Transferable[] = []) => {
    if (!worker) {
      worker = new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<ShapeReply>) => {
        const reply = e.data;
        const p = pending.get(reply.id);
        if (!p) return;
        if ('points' in reply) {
          pending.delete(reply.id);
          p.resolve(reply.points);
        } else if ('error' in reply) {
          pending.delete(reply.id);
          p.reject(new Error(reply.error));
        } else {
          // o worker não consegue decodificar imagem: decodifica aqui e manda só o sorteio para lá
          decodeOnMain(`${base}${p.shape}.png`).then(
            (image) => post({ id: reply.id, shape: p.shape, count, baseUrl: base, body, image }, [image.lum.buffer]),
            (err: unknown) => {
              pending.delete(reply.id);
              p.reject(err instanceof Error ? err : new Error(String(err)));
            },
          );
        }
      };
      worker.onerror = (e) => {
        for (const p of pending.values()) p.reject(new Error(e.message || 'falha no gerador de formas'));
        pending.clear();
      };
    }
    worker.postMessage(req, transfer);
  };

  const get = (id: ShapeId): Promise<Float32Array> => {
    if (disposed) return Promise.reject(new Error('armazém de formas já encerrado'));
    let p = cache.get(id);
    if (!p) {
      p = new Promise<Float32Array>((resolve, reject) => {
        const reqId = nextId++;
        pending.set(reqId, { shape: id, resolve, reject });
        post({ id: reqId, shape: id, count, baseUrl: base, body });
      });
      // uma falha não fica guardada: uma nova tentativa pode dar certo
      p.catch(() => cache.delete(id));
      cache.set(id, p);
    }
    return p;
  };

  return {
    get,
    prefetch: (ids) => {
      for (const id of ids) get(id).catch(() => {}); // o erro aparece para quem pedir a forma de verdade
    },
    dispose: () => {
      disposed = true;
      worker?.terminate();
      worker = null;
      for (const p of pending.values()) p.reject(new Error('armazém de formas encerrado'));
      pending.clear();
      cache.clear();
    },
  };
}
