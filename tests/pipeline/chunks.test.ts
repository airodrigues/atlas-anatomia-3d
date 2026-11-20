import { test, expect } from 'vitest';
import { assignChunks, chunkFor } from '../../tools/pipeline/chunks.ts';
import type { Structure } from '../../tools/pipeline/types.ts';

test.each([
  [{ layer: 'muscles', center: [0, 1.6, 0] }, 'muscles-head'],
  [{ layer: 'muscles', center: [0.3, 1.2, 0] }, 'muscles-upper-limb'],
  [{ layer: 'muscles', center: [-0.3, 1.2, 0] }, 'muscles-upper-limb'],
  [{ layer: 'skeleton', center: [0.1, 0.4, 0] }, 'skeleton-lower-limb'],
  [{ layer: 'skeleton', center: [0.3, 0.75, 0] }, 'skeleton-upper-limb'], // mão: braço pendente abaixo de 0,85 m
  [{ layer: 'muscles', center: [0.15, 0.6, 0] }, 'muscles-lower-limb'], // vasto lateral
  [{ layer: 'arteries', center: [0.05, 1.1, 0] }, 'arteries-trunk'],
  [{ layer: 'nerves', center: [0, 1.45, 0] }, 'nerves-trunk'],
  [{ layer: 'organs', center: [0, 1.1, 0] }, 'organs'],
  [{ layer: 'brain', center: [0, 1.7, 0] }, 'brain'],
  [{ layer: 'attachments', center: [0, 0.2, 0] }, 'attachments'],
] as const)('chunkFor(%o) = %s', (s, exp) => {
  expect(chunkFor(s as unknown as Pick<Structure, 'layer' | 'center'>)).toBe(exp);
});

test('assignChunks preenche só estruturas, nunca grupos', () => {
  const s = [
    { layer: 'organs', center: [0, 1, 0], isGroup: false, chunk: '' },
    { layer: 'organs', center: [0, 1, 0], isGroup: true, chunk: '' },
  ] as unknown as Structure[];
  assignChunks(s);
  expect(s.map((x) => x.chunk)).toEqual(['organs', '']);
});
