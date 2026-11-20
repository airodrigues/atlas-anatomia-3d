import { test, expect } from 'vitest';
import { buildNames, lintName, patternName, type NameSources } from '../../tools/content/names.ts';
import { slugify } from '../../tools/pipeline/names.ts';
import type { Entry } from '../../tools/content/schema.ts';
import type { Layer, Structure } from '../../tools/pipeline/types.ts';

const entry = (key: string, nome: string): Entry => ({
  key, nome, funcao: 'Faz algo.', oQueFaz: 'Explica.', problemas: [{ nome: 'Problema', sintomas: ['a', 'b'] }], revisado: false,
});

const st = (base: string, layer: Layer, extra: Partial<Structure> = {}): Structure =>
  ({
    id: slugify(base, extra.side ?? null, extra.attachment ? 'o' : null), sourceKey: base, rawName: base, display: base, base, system: 'visceral', layer,
    tissue: 'organ', side: null, isVariant: false, attachment: null, isGroup: false, parent: null, children: [], bbox: null, center: null, tris: 1,
    hasUV: false, license: 'x', nonCommercial: false, chunk: 'c', lods: [1], ...extra,
  }) as Structure;

const sources = (dict: Record<string, string>, keep: Record<string, string> = {}): NameSources => ({
  dict: new Map(Object.entries(dict).map(([en, pt]) => [slugify(en, null), { en, pt, file: 't.json' }])),
  keep: new Map(Object.entries(keep).map(([en, motivo]) => [slugify(en, null), { en, motivo, file: 'k.json' }])),
  problems: [],
});

test('regras mecânicas: disco, núcleo pulposo e vértebra numerada', () => {
  expect(patternName('Intervertebral disc C7-T1')).toBe('Disco intervertebral C7-T1');
  expect(patternName('Nucleus pulposus L5-S1')).toBe('Núcleo pulposo L5-S1');
  expect(patternName('Vertebra T10')).toBe('Vértebra T10');
  expect(patternName('Atlas (C1)')).toBeNull();
  expect(patternName('Vertebral artery')).toBeNull();
});

test('verificação: nome correto passa', () => {
  expect(lintName('Deep femoral artery', 'Artéria femoral profunda')).toEqual([]);
  expect(lintName('Left renal vein', 'Veia renal esquerda')).toEqual([]);
  expect(lintName('Anterior branch of obturator nerve', 'Ramo anterior do nervo obturatório')).toEqual([]);
  expect(lintName('Superior mesenteric nodes', 'Linfonodos mesentéricos superiores')).toEqual([]);
  expect(lintName('Fifth rib', 'Quinta costela')).toEqual([]);
  expect(lintName('Anterior basal segmental bronchus of left lung (BVIII)', 'Brônquio segmentar basilar anterior do pulmão esquerdo (BVIII)')).toEqual([]);
  expect(lintName('Azygos vein', 'Veia ázigo')).toEqual([]);
  expect(lintName('(Adductor minimus)', 'Músculo adutor mínimo')).toEqual([]);
  expect(lintName('Extensor carpi radialis brevis', 'Músculo extensor radial curto do carpo')).toEqual([]);
});

test('verificação: termo principal errado ou no número errado', () => {
  expect(lintName('Deep femoral artery', 'Veia femoral profunda').join()).toMatch(/termo principal/);
  expect(lintName('Axillary nodes', 'Linfonodo axilar').join()).toMatch(/termo principal/);
  expect(lintName('Anterior branch of renal artery', 'Artéria renal anterior').join()).toMatch(/termo principal/);
});

test('verificação: lado, posição, profundidade, ordinal e código têm de bater', () => {
  expect(lintName('Left renal vein', 'Veia renal direita').join()).toMatch(/left/);
  expect(lintName('Renal vein', 'Veia renal esquerda').join()).toMatch(/esquerd/);
  expect(lintName('Anterior tibial artery', 'Artéria tibial posterior').join()).toMatch(/anterior/);
  expect(lintName('Deep femoral artery', 'Artéria femoral').join()).toMatch(/deep/);
  expect(lintName('Fifth rib', 'Quarta costela').join()).toMatch(/fifth/);
  expect(lintName('Vertebra C5', 'Vértebra C6').join()).toMatch(/C5/);
  expect(lintName('Posterior segment of liver (I)', 'Segmento posterior do fígado').join()).toMatch(/\(I\)/);
});

test('verificação: resíduo de inglês e concordância de gênero', () => {
  expect(lintName('Facial artery', 'Artéria facial artery').join()).toMatch(/inglês/);
  expect(lintName('Deep femoral artery', 'Artéria femoral profundo').join()).toMatch(/gênero/);
  expect(lintName('Deep femoral vein', 'Veia femoral profunda')).toEqual([]);
  expect(lintName('Short head of biceps brachii', 'Cabeça curto do bíceps braquial').join()).toMatch(/gênero/);
  expect(lintName('Long thoracic nerve', 'Nervo torácico longa').join()).toMatch(/gênero/);
  expect(lintName('Psoas major', 'Músculo psoas maior')).toEqual([]);
});

test('resolução: ficha tem prioridade; dicionário, regra e exceção decidem o resto', () => {
  const structures = [
    st('Liver', 'organs'),
    st('Deep femoral artery', 'arteries', { side: 'l' }),
    st('Deep femoral artery', 'arteries', { side: 'r' }),
    st('Vertebra C5', 'skeleton'),
    st('?x', 'arteries'),
    st('Biceps brachii muscle', 'attachments', { attachment: 'origin' }),
    st('Common extensor tendon', 'attachments', { attachment: 'origin' }),
    st('Angular gyrus', 'brain'),
  ];
  const entries = new Map([
    ['liver', entry('liver', 'Fígado')],
    ['biceps-brachii-muscle', entry('biceps-brachii-muscle', 'Bíceps')],
  ]);
  const r = buildNames(structures, entries, sources({ 'Deep femoral artery': 'Artéria femoral profunda', 'Common extensor tendon': 'Tendão extensor comum' }, { '?x': 'sem nome na fonte' }));
  expect(r.problems).toEqual([]);
  expect(r.names).toEqual({
    'deep-femoral-artery': 'Artéria femoral profunda',
    'vertebra-c5': 'Vértebra C5',
    'common-extensor-tendon': 'Tendão extensor comum',
  });
  expect(r.pending).toEqual(['Angular gyrus']);
  expect(r.kept).toEqual(['x']);
});

test('resolução: chave desconhecida, chave que já tem ficha, exceção duplicada e nomes iguais são erros', () => {
  const structures = [st('Liver', 'organs'), st('Facial artery', 'arteries'), st('Facial vein', 'veins')];
  const entries = new Map([['liver', entry('liver', 'Fígado')]]);
  const r = buildNames(
    structures,
    entries,
    sources({ Liver: 'Fígado', 'Facial artery': 'Artéria facial', 'Facial vein': 'Artéria facial', 'Nasal artery': 'Artéria nasal' }, { 'Facial artery': 'teste' }),
  );
  const all = r.problems.join('\n');
  expect(all).toMatch(/Liver.*já tem ficha/);
  expect(all).toMatch(/Nasal artery.*nenhuma estrutura/);
  expect(all).toMatch(/Facial artery.*dicionário e nas exceções/);
  expect(all).toMatch(/mesmo nome em português/);
  expect(all).toMatch(/Facial vein.*termo principal/);
});

// ---------------------------------------------------------------- dados reais
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PUBLIC_DATA_DIR } from '../../tools/pipeline/config.ts';
import { loadEntries } from '../../tools/content/build.ts';
import { loadNames } from '../../tools/content/names.ts';
import { baseKey } from '../../tools/content/schema.ts';

const STRUCTURES = join(PUBLIC_DATA_DIR, 'structures.json');

test.skipIf(!existsSync(STRUCTURES))('dados reais: todo nome está decidido e passa nas verificações', () => {
  const structures = JSON.parse(readFileSync(STRUCTURES, 'utf8')) as Structure[];
  const entries = loadEntries();
  const r = buildNames(structures, entries, loadNames());
  expect(r.problems).toEqual([]);
  expect(r.pending).toEqual([]);
  // exceções são poucas e deliberadas: se crescerem, é para olhar
  expect(r.kept.length).toBeLessThanOrEqual(10);
  // toda estrutura chega a um nome em português, salvo as exceções
  const kept = new Set(r.kept);
  const semNome = structures.filter((s) => !entries.has(baseKey(s)) && !r.names[baseKey(s)] && !kept.has(baseKey(s)));
  expect(semNome.map((s) => s.id)).toEqual([]);
  expect(Object.keys(r.names).length).toBeGreaterThan(2000);
});
