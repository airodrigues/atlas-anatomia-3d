import { test, expect } from 'vitest';
import { parseCollectionCsv } from '../../tools/pipeline/layers-csv.ts';

const csv = 'Skin-1,Skin-2\nEyebrow.r,Lesser supraclavicular fossa.r\nEyebrow.l,\n';

test('coluna = subgrupo, células vazias ignoradas', () => {
  const m = parseCollectionCsv('Skin', csv);
  expect(m.get('Eyebrow.l')).toEqual({ collection: 'Skin', subgroup: 'Skin-1' });
  expect(m.get('Lesser supraclavicular fossa.r')?.subgroup).toBe('Skin-2');
  expect(m.size).toBe(3);
});

test('apara espaços e aceita CRLF', () => {
  const m = parseCollectionCsv('Bones', 'Bones-1\r\n  Femur.l \r\n');
  expect(m.get('Femur.l')).toEqual({ collection: 'Bones', subgroup: 'Bones-1' });
});
