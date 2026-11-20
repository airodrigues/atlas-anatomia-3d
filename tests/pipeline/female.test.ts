import { describe, expect, it } from 'vitest';
import { buildStructures } from '../../tools/pipeline/build-structures.ts';
import { assignChunks, chunkFor } from '../../tools/pipeline/chunks.ts';
import { classify } from '../../tools/pipeline/classify.ts';
import { licenseFor } from '../../tools/pipeline/licenses.ts';
import { buildManifest, validate } from '../../tools/pipeline/report.ts';
import { sexOf } from '../../tools/pipeline/sex.ts';
import { ADOPTED_BY, DERIVED_PIECES, FEMALE_GROUPS, FEMALE_PIECES } from '../../tools/pipeline/female/table.ts';
import { femaleNodes } from '../../tools/pipeline/female/nodes.ts';
import { parseName, slugify } from '../../tools/pipeline/names.ts';
import type { RawNode, Structure } from '../../tools/pipeline/types.ts';

const mesh = (key: string, parentKey: string | null = null, extra: Partial<RawNode> = {}): RawNode => ({
  key, parentKey, name: key, type: 'MESH', bbox: [[-0.1, 0.9, -0.1], [0.1, 1.1, 0.1]], tris: 100, verts: 60, hasUV: false, ...extra,
});
const empty = (key: string, parentKey: string | null = null, extra: Partial<RawNode> = {}): RawNode => ({
  key, parentKey, name: key, type: 'EMPTY', bbox: null, tris: 0, verts: 0, hasUV: false, ...extra,
});

describe('de que corpo é cada peça', () => {
  it('tudo o que vem do sistema feminino é do corpo feminino', () => {
    expect(sexOf('female', 'Uterus', [])).toBe('f');
    expect(sexOf('female', 'Female urethra', [])).toBe('f');
  });

  it('genital masculino, uretra, vasos do pênis e testiculares e a pele genital são do corpo masculino', () => {
    for (const [system, base, ancestry] of [
      ['visceral', 'Prostate', ['Male internal genitalia', 'Male genital system', 'Genital systems']],
      ['visceral', 'Male genital system', ['Genital systems']],
      ['visceral', 'Glans penis', ['Penis', 'Male external genitalia']],
      ['visceral', 'Testis', ['Male internal genitalia']],
      ['visceral', 'Urethra', ['Urinary system']],
      ['cardiovascular', 'Dorsal artery of penis', ['Internal pudendal artery']],
      ['cardiovascular', 'Superficial dorsal veins of penis', []],
      ['cardiovascular', 'Left testicular artery', ['Abdominal aorta']],
      ['cardiovascular', 'Right testicular vein', []],
      ['regions', 'Urogenital region', ['Regions of perineum']],
      // descem até o escroto: no corpo feminino ficariam para fora da pele
      ['cardiovascular', 'External pudendal veins', ['Great saphenous vein']],
      ['cardiovascular', 'Superficial external pudendal artery', ['Femoral artery']],
      ['nervous', 'Genital branch of genitofemoral nerve', ['Genitofemoral nerve']],
    ] as const) expect(sexOf(system, base, [...ancestry]), base).toBe('m');
  });

  it('o resto vale para os dois', () => {
    for (const [system, base, ancestry] of [
      ['visceral', 'Urinary bladder', ['Urinary system']],
      ['visceral', 'Genital systems', []],
      ['cardiovascular', 'Internal pudendal artery', []],
      ['nervous', 'Pudendal nerve', ['Sacral plexus']],
      ['nervous', 'Femoral branch of genitofemoral nerve', ['Genitofemoral nerve']],
      ['cardiovascular', 'Deep external pudendal artery', ['Femoral artery']],
      ['regions', 'Anal region', ['Regions of perineum']],
      ['regions', 'Mammary region', ['Pectoral region']],
      ['muscular', 'External anal sphincter', ['Perineal muscles']],
    ] as const) expect(sexOf(system, base, [...ancestry]), base).toBeNull();
  });
});

describe('tabela das peças femininas', () => {
  const keys = [...FEMALE_GROUPS.map((g) => g.key), ...FEMALE_PIECES.map((p) => p.key), ...DERIVED_PIECES.map((p) => p.key)];

  it('não repete chave nem id, e todo pai existe', () => {
    expect(new Set(keys).size).toBe(keys.length);
    const ids = keys.map((k) => {
      const p = parseName(k);
      return slugify(p.base, p.side);
    });
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of [...FEMALE_GROUPS, ...FEMALE_PIECES, ...DERIVED_PIECES]) if (p.parent) expect(keys, `pai de ${p.key}`).toContain(p.parent);
    for (const k of Object.keys(ADOPTED_BY)) expect(keys, `adotado ${k}`).toContain(k);
  });

  it('lado no nome combina com o lado do arquivo de origem', () => {
    for (const p of FEMALE_PIECES) {
      const side = parseName(p.key).side;
      if (/-(l|r)\.glb$/.test(p.file)) expect(side, p.key).toBe(p.file.match(/-(l|r)\.glb$/)![1]);
      else expect(side, p.key).toBeNull();
    }
  });

  it('não traz as paredes do útero (repetem corpo e fundo) nem pele, pelve, bexiga e placenta', () => {
    expect(FEMALE_PIECES.some((p) => /wall_of_uterus|ostium|cornua|tubercles/.test(p.node))).toBe(false);
    expect(FEMALE_PIECES.some((p) => /skin|pelvis|bladder|placenta/.test(p.file))).toBe(false);
  });

  it('tem teto de triângulos razoável no total', () => {
    const total = FEMALE_PIECES.reduce((a, p) => a + p.maxTris, 0);
    expect(total).toBeLessThan(130_000);
    expect(Math.max(...FEMALE_PIECES.map((p) => p.maxTris))).toBeLessThanOrEqual(14_000);
  });

  it('vira nós no formato do pipeline: grupos vazios, peças com caixa e adoção por estrutura existente', () => {
    const box = (): [[number, number, number], [number, number, number]] => [[0, 0, 0], [1, 1, 1]];
    const measured = new Map([...FEMALE_PIECES, ...DERIVED_PIECES].map((p) => [p.key, { bbox: box(), tris: 12, verts: 8 }]));
    const nodes = femaleNodes(measured);
    expect(nodes).toHaveLength(keys.length);
    const by = new Map(nodes.map((n) => [n.key, n]));
    expect(by.get('Uterus.g')).toMatchObject({ type: 'EMPTY', parentKey: 'Female genital system.g', bbox: null });
    expect(by.get('Cervix of uterus')).toMatchObject({ type: 'MESH', parentKey: 'Uterus.g', tris: 12, verts: 8 });
    expect(by.get('Female genital system.g')!.parentId).toBe('genital-systems');
    expect(by.get('Female urethra')!.parentId).toBe('urinary-system');
    expect(by.get('Breast.l')!.parentId).toBeUndefined();
    measured.delete('Ovary.l');
    expect(() => femaleNodes(measured)).toThrow(/Ovary\.l/);
  });
});

describe('estruturas do sistema feminino', () => {
  const systems = [
    {
      system: 'visceral' as const,
      nodes: [
        empty('Genital systems.g'), empty('Male genital system.g', 'Genital systems.g'), mesh('Prostate', 'Male genital system.g'),
        empty('Urinary system.g'), mesh('Urethra', 'Urinary system.g'), mesh('Urinary bladder', 'Urinary system.g'),
      ],
    },
    {
      system: 'female' as const,
      nodes: [
        empty('Female genital system.g', null, { parentId: 'genital-systems' }),
        empty('Uterus.g', 'Female genital system.g'),
        mesh('Body of uterus', 'Uterus.g'),
        mesh('Ovary.l', 'Female genital system.g'),
        mesh('Female urethra', null, { parentId: 'urinary-system' }),
        mesh('Breast.l'),
        mesh('Nipple.l', 'Breast.l'),
        mesh('Lobes of mammary gland.l', 'Breast.l'),
        mesh('Female urogenital region.l'),
      ],
    },
  ];
  const all = buildStructures(systems, new Map());
  const by = Object.fromEntries(all.map((s) => [s.id, s])) as Record<string, Structure>;

  it('marca o corpo de cada peça', () => {
    expect(by['uterus']!.sex).toBe('f');
    expect(by['body-of-uterus']!.sex).toBe('f');
    expect(by['prostate']!.sex).toBe('m');
    expect(by['male-genital-system']!.sex).toBe('m');
    expect(by['urethra']!.sex).toBe('m');
    expect(by['urinary-bladder']!.sex).toBeUndefined();
    expect(by['genital-systems']!.sex).toBeUndefined();
  });

  it('classifica camada e tecido pela tabela', () => {
    expect(by['body-of-uterus']).toMatchObject({ layer: 'organs', tissue: 'organ' });
    expect(by['ovary-l']).toMatchObject({ layer: 'organs', tissue: 'gland', side: 'l' });
    expect(by['breast-l']).toMatchObject({ layer: 'skin', tissue: 'skin', isGroup: false });
    expect(by['nipple-l']).toMatchObject({ layer: 'skin', tissue: 'skin', parent: 'breast-l' });
    expect(by['lobes-of-mammary-gland-l']).toMatchObject({ layer: 'organs', tissue: 'gland', parent: 'breast-l' });
    expect(by['female-urogenital-region-l']).toMatchObject({ layer: 'skin', tissue: 'skin' });
    expect(classify('female', 'Suspensory ligaments of breast', ['Breast'], [])).toEqual({ layer: 'organs', tissue: 'ligament' });
    expect(() => classify('female', 'Peça que não está na tabela', [], [])).toThrow(/tabela/);
  });

  it('pendura as raízes femininas em estruturas que já existem', () => {
    expect(by['female-genital-system']!.parent).toBe('genital-systems');
    expect(by['genital-systems']!.children).toEqual(['male-genital-system', 'female-genital-system']);
    expect(by['female-urethra']!.parent).toBe('urinary-system');
    expect(by['urinary-system']!.children).toContain('female-urethra');
    expect(by['breast-l']!.parent).toBeNull();
  });

  it('dá licença e crédito da HRA às peças femininas', () => {
    expect(by['body-of-uterus']).toMatchObject({ license: 'CC-BY-4.0', nonCommercial: false });
    expect(by['body-of-uterus']!.credit).toMatch(/HRA.*Visible Human Female/);
    expect(licenseFor('visceral', 'Prostate', [])).toMatchObject({ license: 'CC-BY-SA-4.0' });
  });

  it('põe as peças femininas em chunks próprios, separados por camada', () => {
    assignChunks(all);
    expect(by['body-of-uterus']!.chunk).toBe('organs-female');
    expect(by['lobes-of-mammary-gland-l']!.chunk).toBe('organs-female');
    expect(by['breast-l']!.chunk).toBe('skin-female');
    expect(by['prostate']!.chunk).toBe('organs'); // as masculinas ficam onde estavam
    expect(chunkFor({ layer: 'organs', center: [0, 1, 0] })).toBe('organs');
  });

  it('o manifesto diz de que corpo é o chunk, e a contagem esperada inclui as peças femininas', () => {
    assignChunks(all);
    const lod = (chunk: string) => ({ chunk, lod: 0, file: `${chunk}.lod0.glb`, bytes: 10, tris: 10, ratio: 1 });
    const manifest = buildManifest(all, [lod('organs'), lod('organs-female'), lod('skin-female')]);
    expect(manifest.chunks.map((c) => [c.name, c.layer, c.sex])).toEqual([
      ['organs', 'organs', undefined],
      ['organs-female', 'organs', 'f'],
      ['skin-female', 'skin', 'f'],
    ]);
    const real = all.filter((s) => !s.isGroup).length;
    expect(validate(all, manifest, real)).toEqual([]);
  });
});
