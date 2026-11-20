import { test, expect } from 'vitest';
import { parseName, slugify } from '../../tools/pipeline/names.ts';

test.each([
  ['Femur.l', { rawName: 'Femur.l', base: 'Femur', display: 'Femur', side: 'l', kind: 'structure', isVariant: false }],
  ['Thymus.j', { base: 'Thymus', kind: 'label' }],
  ['Pancreatic impression of spleen.i', { kind: 'label' }],
  ['(Pancreatic impression of spleen).j', { kind: 'label', base: '(Pancreatic impression of spleen)' }],
  ['Thymus.g', { base: 'Thymus', kind: 'group' }],
  ['Cheek.t', { base: 'Cheek', kind: 'structure' }], // grupo vs estrutura decidido pelo tipo do nó (Task 6)
  ['Lobe.s', { base: 'Lobe', kind: 'structure' }],
  ['(Anterior tibial node).r', { base: '(Anterior tibial node)', display: 'Anterior tibial node', side: 'r', isVariant: true }],
  ['(Retropyloric nodes)', { display: 'Retropyloric nodes', side: null, isVariant: true }],
  ['Cross Section X.004', { kind: 'cross-section' }],
  ['Cross Section Z', { kind: 'cross-section' }],
  ['Frontal region.l.001', { rawName: 'Frontal region.l', base: 'Frontal region', side: 'l' }],
  ['Lymph node', { base: 'Lymph node', side: null, kind: 'structure' }],
  ['Segment I (caudate lobe) of liver', { base: 'Segment I (caudate lobe) of liver', isVariant: false }],
])('parseName(%s)', (raw, expected) => {
  expect(parseName(raw)).toMatchObject(expected);
});

test('slugify', () => {
  expect(slugify('Femur', 'l')).toBe('femur-l');
  expect(slugify('(Accessory pancreas)', null)).toBe('accessory-pancreas');
  expect(slugify('Ramo / ântero-lateral: C1', null)).toBe('ramo-antero-lateral-c1');
  expect(slugify("Muscle of Treitz's", 'r')).toBe('muscle-of-treitz-s-r');
});

test('slug sempre seguro para nome de arquivo', () => {
  for (const s of ['Ä<>:"/\\|?*b', '  ..  x  ..', 'Á É Í', '---a---']) {
    expect(slugify(s, null)).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  }
});
