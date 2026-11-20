import { test, expect } from 'vitest';
import { buildStructures } from '../../tools/pipeline/build-structures.ts';
import type { RawNode } from '../../tools/pipeline/types.ts';

const box = (y = 1): RawNode['bbox'] => [[-0.1, y - 0.1, -0.1], [0.1, y + 0.1, 0.1]];
const mesh = (key: string, parentKey: string | null = null): RawNode => ({
  key, parentKey, name: key, type: 'MESH', bbox: box(), tris: 100, verts: 60, hasUV: false,
});
const empty = (key: string, parentKey: string | null = null): RawNode => ({
  key, parentKey, name: key, type: 'EMPTY', bbox: null, tris: 0, verts: 0, hasUV: false,
});

test('ids únicos em colisão entre sistemas', () => {
  const s = buildStructures(
    [
      { system: 'muscular', nodes: [mesh('Iliotibial tract.l')] },
      { system: 'joints', nodes: [mesh('Iliotibial tract.l')] },
    ],
    new Map(),
  );
  expect(s.map((x) => x.id)).toEqual(['iliotibial-tract-l', 'iliotibial-tract-l--joints']);
});

test('nome repetido no mesmo sistema vira -2, -3 (não --sistema)', () => {
  const s = buildStructures(
    [{ system: 'skeletal', nodes: [mesh('Longissimus thoracis muscle.el'), mesh('Longissimus thoracis muscle.el.001'), mesh('Longissimus thoracis muscle.el.002')] }],
    new Map(),
  );
  expect(s.map((x) => x.id)).toEqual(['longissimus-thoracis-muscle-e-l', 'longissimus-thoracis-muscle-e-l-2', 'longissimus-thoracis-muscle-e-l-3']);
});

test('mesh-pai e empty .t viram hierarquia', () => {
  const s = buildStructures(
    [{ system: 'regions', nodes: [
      empty('Regions of face.g'), mesh('Buccal region.r', 'Regions of face.g'),
      empty('Cheek.t', 'Buccal region.r'), mesh('Cheek', 'Cheek.t'),
    ] }],
    new Map(),
  );
  const byId = Object.fromEntries(s.map((x) => [x.id, x]));
  const buccal = byId['buccal-region-r']!;
  expect(buccal.isGroup).toBe(false); // mesh-pai continua estrutura
  expect(buccal.children).toHaveLength(1);
  const cheekGroup = byId[buccal.children[0]!]!;
  expect(cheekGroup.isGroup).toBe(true); // empty .t vira grupo
  const cheekMesh = s.find((x) => !x.isGroup && x.base === 'Cheek')!;
  expect(cheekMesh.parent).toBe(cheekGroup.id);
  expect(cheekMesh.id).not.toBe(cheekGroup.id); // colisão de id resolvida
  expect(cheekGroup.center).toEqual([0, 1, 0]); // grupo sob mesh também ganha bbox/centro
});

test('chave de origem, sufixo .001, lado, centro e licença preenchidos', () => {
  const [femur] = buildStructures([{ system: 'skeletal', nodes: [mesh('Femur.l.001')] }], new Map());
  expect(femur).toMatchObject({
    id: 'femur-l', sourceKey: 'Femur.l.001', rawName: 'Femur.l', display: 'Femur', side: 'l',
    layer: 'skeleton', tissue: 'bone', isGroup: false, license: 'CC-BY-SA-4.0', nonCommercial: false, chunk: '',
  });
  expect(femur!.center).toEqual([0, 1, 0]);
});

test('ancestrais decidem a classificação (coração dentro de Heart.g)', () => {
  const s = buildStructures(
    [{ system: 'cardiovascular', nodes: [empty('Arterial system.g'), empty('Heart.g', 'Arterial system.g'), mesh('Left ventricle', 'Heart.g')] }],
    new Map(),
  );
  expect(s.find((x) => x.base === 'Left ventricle')).toMatchObject({ layer: 'heart', tissue: 'heart' });
});

test('rótulos nunca entram', () => {
  expect(buildStructures([{ system: 'lymphoid', nodes: [mesh('Thymus.j')] }], new Map())).toHaveLength(0);
});
