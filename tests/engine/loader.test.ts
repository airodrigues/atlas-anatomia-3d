import { test, expect } from 'vitest';
import { ChunkLoader } from '../../src/engine/loader.ts';
import { LayerState } from '../../src/engine/layers.ts';
import { deferred, flush, manifestOf } from './helpers.ts';

const manifest = manifestOf({ skin: ['skin'], organs: ['organs'], skeleton: ['skeleton-head', 'skeleton-trunk'], muscles: ['muscles-trunk'] });

function setup(fetchChunk: (file: string) => Promise<string[]>, concurrency?: number) {
  const layers = new LayerState(manifest);
  const added: string[] = [];
  const loader = new ChunkLoader<string>({ layers, manifest, fetchChunk, addChunk: (chunk) => added.push(chunk), concurrency });
  return { layers, added, loader };
}

test('carrega só camadas ligadas, em ordem, e reage quando uma camada é ligada', async () => {
  const fetched: string[] = [];
  const { layers, added, loader } = setup(async (f) => (fetched.push(f), []), 1);
  loader.start();
  await loader.whenIdle();
  expect(added).toEqual(['skin', 'organs', 'skeleton-head', 'skeleton-trunk']);
  expect(loader.progress('skeleton')).toEqual({ loaded: 2, total: 2 });
  expect(loader.progress('muscles')).toEqual({ loaded: 0, total: 1 });

  layers.set('muscles', true);
  await loader.whenIdle();
  expect(added.at(-1)).toBe('muscles-trunk');
  layers.set('muscles', false);
  layers.set('muscles', true);
  await loader.whenIdle();
  expect(fetched.filter((f) => f.startsWith('muscles')).length).toBe(1); // nunca baixa duas vezes
});

test('falha de um chunk não trava os outros e aparece no progresso da camada', async () => {
  const { added, loader } = setup(async (f) => {
    if (f.startsWith('organs')) throw new Error('404');
    return [];
  });
  loader.start();
  await loader.whenIdle();
  expect(added.sort()).toEqual(['skeleton-head', 'skeleton-trunk', 'skin']);
  expect(loader.progress('organs').error).toMatch(/organs.*404/);
  expect(loader.progress('skin').error).toBeUndefined();
});

test('respeita o limite de concorrência', async () => {
  let inFlight = 0;
  let max = 0;
  const gates: ReturnType<typeof deferred<string[]>>[] = [];
  const { loader } = setup(() => {
    inFlight++;
    max = Math.max(max, inFlight);
    const g = deferred<string[]>();
    gates.push(g);
    return g.promise.finally(() => inFlight--);
  }, 2);
  loader.start();
  await flush();
  expect(inFlight).toBe(2);
  while (gates.length) {
    gates.shift()!.resolve([]);
    await flush();
  }
  await loader.whenIdle();
  expect(max).toBe(2);
});

test('onProgress avisa a cada chunk concluído', async () => {
  const { loader } = setup(async () => []);
  let calls = 0;
  loader.onProgress(() => calls++);
  loader.start();
  await loader.whenIdle();
  expect(calls).toBeGreaterThanOrEqual(4);
});
