import { expect, test } from 'vitest';
import { BODIES, DEFAULT_BODY, resolveBody } from '../../src/engine/body.ts';
import { ChunkLoader } from '../../src/engine/loader.ts';
import { LayerState } from '../../src/engine/layers.ts';
import { StructureRegistry } from '../../src/engine/registry.ts';
import type { Manifest } from '../../tools/pipeline/types.ts';
import { group, manifestOf, mesh } from './helpers.ts';

test('corpo inicial: endereço ganha da preferência salva; valor estranho cai no padrão', () => {
  expect(DEFAULT_BODY).toBe('m');
  expect(BODIES.map((b) => [b.id, b.label])).toEqual([['m', 'Masculino'], ['f', 'Feminino']]);
  expect(resolveBody('', null)).toBe('m');
  expect(resolveBody('', 'f')).toBe('f');
  expect(resolveBody('?corpo=feminino', 'm')).toBe('f');
  expect(resolveBody('?corpo=masculino', 'f')).toBe('m');
  expect(resolveBody('?corpo=outro', 'x')).toBe('m');
});

const structures = [
  group('genital', ['male', 'female']),
  { ...group('male', ['prostate'], 'genital'), sex: 'm' as const },
  { ...mesh('prostate', 'male'), sex: 'm' as const },
  { ...group('female', ['uterus'], 'genital'), sex: 'f' as const },
  { ...group('uterus', ['body'], 'female'), sex: 'f' as const },
  { ...mesh('body', 'uterus'), sex: 'f' as const, chunk: 'organs-female' },
  group('urinary', ['bladder', 'urethra', 'f-urethra']),
  mesh('bladder', 'urinary'),
  { ...mesh('urethra', 'urinary'), sex: 'm' as const },
  { ...mesh('f-urethra', 'urinary'), sex: 'f' as const, chunk: 'organs-female' },
  group('only-male', ['male-thing']),
  { ...mesh('male-thing', 'only-male'), sex: 'm' as const },
];

test('o registro sabe o que existe em cada corpo, inclusive grupos que ficam vazios', () => {
  const r = new StructureRegistry(structures);
  expect(r.inBody('bladder', 'f')).toBe(true);
  expect(r.inBody('prostate', 'f')).toBe(false);
  expect(r.inBody('prostate', 'm')).toBe(true);
  expect(r.inBody('body', 'm')).toBe(false);
  expect(r.inBody('uterus', 'm')).toBe(false);
  expect(r.inBody('genital', 'f')).toBe(true); // tem o sistema feminino dentro
  expect(r.inBody('only-male', 'f')).toBe(false); // grupo sem marca, mas só com peças masculinas
  expect(r.inBody('only-male', 'm')).toBe(true);
  expect(r.inBody('nao-existe', 'm')).toBe(false);
});

test('peças fora do corpo escolhido, e malhas de um grupo só do corpo escolhido', () => {
  const r = new StructureRegistry(structures);
  const ids = (gids: number[]) => gids.map((g) => r.get(g)!.id).sort();
  expect(ids(r.gidsOutside('f'))).toEqual(['male-thing', 'prostate', 'urethra']);
  expect(ids(r.gidsOutside('m'))).toEqual(['body', 'f-urethra']);
  expect(ids(r.meshGidsOf('urinary', { body: 'f' }))).toEqual(['bladder', 'f-urethra']);
  expect(ids(r.meshGidsOf('urinary', { body: 'm' }))).toEqual(['bladder', 'urethra']);
  expect(ids(r.meshGidsOf('urinary'))).toEqual(['bladder', 'f-urethra', 'urethra']);
});

const withSex = (m: Manifest, sexed: Record<string, 'f' | 'm'>): Manifest => ({
  ...m,
  chunks: m.chunks.map((c) => (sexed[c.name] ? { ...c, sex: sexed[c.name] } : c)),
});
const manifest = withSex(manifestOf({ skin: ['skin', 'skin-female'], organs: ['organs', 'organs-female'] }), { 'skin-female': 'f', 'organs-female': 'f' });

test('camadas: chunk de outro corpo não é pedido nem conta no total', () => {
  const ls = new LayerState(manifest);
  expect(ls.body).toBe('m');
  expect(ls.pendingChunks(new Set())).toEqual(['skin', 'organs']);
  expect(ls.chunksOf('organs')).toEqual(['organs']);
  const seen: string[] = [];
  ls.onBody((b) => seen.push(b));
  ls.setBody('f');
  ls.setBody('f');
  expect(seen).toEqual(['f']);
  expect(ls.chunksOf('organs')).toEqual(['organs', 'organs-female']);
  expect(ls.pendingChunks(new Set(['skin', 'organs']))).toEqual(['skin-female', 'organs-female']);
  expect(new LayerState(manifest, {}, 'f').body).toBe('f');
});

test('carregador: o chunk feminino só é baixado quando o corpo feminino é escolhido', async () => {
  const layers = new LayerState(manifest);
  const fetched: string[] = [];
  const loader = new ChunkLoader<string>({ layers, manifest, fetchChunk: async (f) => (fetched.push(f), []), addChunk: () => {} });
  let notified = 0;
  loader.onProgress(() => notified++);
  loader.start();
  await loader.whenIdle();
  expect(fetched.sort()).toEqual(['organs.lod0.glb', 'skin.lod0.glb']);
  expect(loader.progress('organs')).toEqual({ loaded: 1, total: 1 });

  const before = notified;
  layers.setBody('f');
  expect(loader.progress('organs')).toEqual({ loaded: 1, total: 2 });
  expect(notified).toBeGreaterThan(before); // quem mostra o progresso é avisado na hora
  await loader.whenIdle();
  expect(fetched.sort()).toEqual(['organs-female.lod0.glb', 'organs.lod0.glb', 'skin-female.lod0.glb', 'skin.lod0.glb']);
  expect(loader.progress('organs')).toEqual({ loaded: 2, total: 2 });

  layers.setBody('m');
  expect(loader.progress('organs')).toEqual({ loaded: 1, total: 1 });
  layers.setBody('f');
  await loader.whenIdle();
  expect(fetched).toHaveLength(4); // nunca baixa duas vezes
});
