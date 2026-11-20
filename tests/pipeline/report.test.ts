import { test, expect } from 'vitest';
import { renderReport, validate, warnings, type Manifest } from '../../tools/pipeline/report.ts';
import type { Structure } from '../../tools/pipeline/types.ts';

const s = (rawName: string, id = rawName, extra: Partial<Structure> = {}): Structure => ({
  id, sourceKey: rawName, rawName, display: rawName, base: rawName, system: 'visceral', layer: 'organs', tissue: 'organ',
  side: null, isVariant: false, attachment: null, isGroup: false, parent: null, children: [], bbox: null, center: null,
  tris: 10, hasUV: false, license: 'CC-BY-SA-4.0', nonCommercial: false, chunk: 'organs', lods: [10, 5, 2], ...extra,
});
const manifest = (lod0Bytes: number): Manifest => ({
  chunks: [{ name: 'organs', layer: 'organs', lods: [{ lod: 0, file: 'organs.lod0.glb', bytes: lod0Bytes, tris: 10, ratio: 1 }] }],
  totalBytes: lod0Bytes, lod0Bytes,
});

test('validate acusa rótulo e duplicata; orçamento não é erro', () => {
  const errs = validate([s('a'), s('a'), s('Thymus.j', 'thymus')], manifest(71e6), 3).join('\n');
  expect(errs).toMatch(/duplicad/);
  expect(errs).toMatch(/\.j/);
  expect(errs).not.toMatch(/MB/); // orçamento é só aviso
});

test('validate aceita contagem dentro de 1%', () => {
  expect(validate(Array.from({ length: 3910 }, (_, i) => s('x' + i)), manifest(1), 3933)).toEqual([]);
});

test('validate acusa contagem fora de 1% e estrutura sem chunk', () => {
  const errs = validate([s('a', 'a', { chunk: '' })], manifest(1), 3933).join('\n');
  expect(errs).toMatch(/contagem/i);
  expect(errs).toMatch(/sem chunk/);
});

test('avisos de orçamento, tamanho de chunk e LOD2 alto', () => {
  const m = manifest(71e6);
  m.chunks[0]!.lods.push({ lod: 2, file: 'organs.lod2.glb', bytes: 5e5, tris: 4, ratio: 0.4 });
  const w = warnings(m).join('\n');
  expect(w).toMatch(/70 MB/);
  expect(w).toMatch(/fora de 1–6 MB/);
  expect(w).toMatch(/LOD2/);
});

test('relatório traz tabela sistema × camada × tecido', () => {
  const md = renderReport([s('a'), s('b', 'b', { system: 'skeletal', layer: 'skeleton', tissue: 'bone' })], manifest(1), [], []);
  expect(md).toContain('| skeletal | skeleton | bone | 1 |');
  expect(md).toContain('| visceral | organs | organ | 1 |');
});
