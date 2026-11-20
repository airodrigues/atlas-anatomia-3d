import { test, expect } from 'vitest';
import { resolveContent } from '../../tools/content/resolve.ts';
import { lintWording, validateEntry, type Entry } from '../../tools/content/schema.ts';
import { buildNames, type NameSources } from '../../tools/content/names.ts';
import { slugify } from '../../tools/pipeline/names.ts';
import type { Layer, Structure } from '../../tools/pipeline/types.ts';

const entry = (key: string, extra: Partial<Entry> = {}): Entry => ({
  key, nome: key, funcao: 'Faz algo.', oQueFaz: 'Explica.', problemas: [{ nome: 'Problema', sintomas: ['a', 'b'] }], revisado: false, ...extra,
});
const inner = (key: string) => entry(key, { alvoDoMouse: false });

const st = (base: string, layer: Layer, parent: string | null, extra: Partial<Structure> = {}): Structure => {
  const id = slugify(base, extra.side ?? null) + (extra.isGroup ? '-g' : '');
  return {
    sourceKey: id, rawName: base, display: base, base, system: 'visceral', layer, tissue: 'organ', side: null, isVariant: false, attachment: null,
    isGroup: false, parent, children: [], bbox: null, center: null, tris: 1, hasUV: false, license: 'x', nonCommercial: false, chunk: 'c', lods: [1], ...extra, id,
  } as Structure;
};

test('ficha de parte interna dá conteúdo, mas o alvo do mouse continua sendo a parte maior', () => {
  const s = [
    st('Heart', 'heart', null, { isGroup: true }),
    st('Left ventricle', 'heart', 'heart-g'),
    st('Brain', 'brain', null, { isGroup: true }),
    st('Parietal lobe', 'brain', 'brain-g', { isGroup: true }),
    st('Angular gyrus', 'brain', 'parietal-lobe-g', { side: 'l' }),
  ];
  const entries = new Map([entry('heart'), inner('left-ventricle'), entry('brain'), inner('parietal-lobe'), entry('@heart'), entry('@brain')].map((e) => [e.key, e]));
  const r = resolveContent(s, entries);
  // a peça com ficha interna mostra a própria ficha, mas fora do foco quem acende é o coração
  expect(r.get('left-ventricle')).toEqual({ own: 'left-ventricle', inherit: 'left-ventricle', via: 'propria', landmark: 'heart-g' });
  // a peça sob um grupo com ficha interna herda dele, e o alvo continua sendo o encéfalo
  expect(r.get('angular-gyrus-l')).toEqual({ own: null, inherit: 'parietal-lobe', via: 'ancestral', landmark: 'brain-g' });
  expect(r.get('parietal-lobe-g')).toEqual({ own: 'parietal-lobe', inherit: 'parietal-lobe', via: 'propria', landmark: 'brain-g' });
});

test('ficha de conjunto amplo: cada peça continua sendo o próprio alvo e herda o conteúdo do conjunto', () => {
  const s = [st('Muscles of hand', 'muscles', null, { isGroup: true }), st('Lumbrical muscles of hand', 'muscles', 'muscles-of-hand-g', { side: 'l' })];
  const entries = new Map([inner('muscles-of-hand'), entry('@muscles')].map((e) => [e.key, e]));
  const r = resolveContent(s, entries);
  expect(r.get('lumbrical-muscles-of-hand-l')).toEqual({ own: null, inherit: 'muscles-of-hand', via: 'ancestral', landmark: null });
  expect(r.get('muscles-of-hand-g')!.landmark).toBeNull();
});

test('vasos: tronco com ficha interna não vira alvo dos ramos, e um grupo interno não interrompe a subida', () => {
  const s = [
    st('Aorta', 'arteries', null, { isGroup: true }),
    st('Arteries of trunk', 'arteries', 'aorta-g', { isGroup: true }),
    st('Lumbar arteries', 'arteries', 'arteries-of-trunk-g'),
    st('Axillary artery', 'arteries', null),
    st('Brachial artery', 'arteries', 'axillary-artery'),
  ];
  const entries = new Map([entry('aorta'), inner('arteries-of-trunk'), inner('axillary-artery'), entry('@arteries')].map((e) => [e.key, e]));
  const r = resolveContent(s, entries);
  expect(r.get('lumbar-arteries')).toEqual({ own: null, inherit: 'arteries-of-trunk', via: 'ancestral', landmark: 'aorta-g' });
  expect(r.get('axillary-artery')).toEqual({ own: 'axillary-artery', inherit: 'axillary-artery', via: 'propria', landmark: null });
  expect(r.get('brachial-artery')).toEqual({ own: null, inherit: 'axillary-artery', via: 'ancestral', landmark: null });
});

test('esquema: alvoDoMouse, se presente, é booleano', () => {
  expect(validateEntry(inner('x'))).toEqual([]);
  expect(validateEntry({ ...entry('x'), alvoDoMouse: 'não' as never }).join()).toMatch(/alvoDoMouse/);
});

test('redação: sem números, sem "mais comum", sem tratamento nos problemas', () => {
  expect(lintWording(entry('x'))).toEqual([]);
  expect(lintWording(entry('x', { problemas: [{ nome: 'Atinge 30% das pessoas', sintomas: ['a', 'b'] }] })).join()).toMatch(/número/);
  expect(lintWording(entry('x', { problemas: [{ nome: 'A doença mais comum do órgão', sintomas: ['a', 'b'] }] })).join()).toMatch(/mais comum/);
  expect(lintWording(entry('x', { problemas: [{ nome: 'Gripe', sintomas: ['Tome um remédio', 'b'] }] })).join()).toMatch(/tratamento/);
  expect(lintWording(entry('x', { funcao: 'É o principal risco para o coração.' })).join()).toMatch(/principal/);
  // "principal" como adjetivo anatômico comum é permitido fora dos problemas
  expect(lintWording(entry('x', { oQueFaz: 'É a principal artéria do braço.' }))).toEqual([]);
});

test('nomes: ficha e dicionário convivem; o nome técnico do dicionário continua disponível', () => {
  const structures = [st('Elbow joint', 'joints', null), st('Facial artery', 'arteries', null)];
  const entries = new Map([entry('elbow-joint', { nome: 'Cotovelo' })].map((e) => [e.key, e]));
  const src: NameSources = {
    dict: new Map([
      ['elbow-joint', { en: 'Elbow joint', pt: 'Articulação do cotovelo', file: 't.json' }],
      ['facial-artery', { en: 'Facial artery', pt: 'Artéria facial', file: 't.json' }],
    ]),
    keep: new Map(),
    problems: [],
  };
  const r = buildNames(structures, entries, src);
  expect(r.problems).toEqual([]);
  expect(r.pending).toEqual([]);
  expect(r.names).toEqual({ 'elbow-joint': 'Articulação do cotovelo', 'facial-artery': 'Artéria facial' });
});

// ---------------------------------------------------------------- dados reais
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PUBLIC_DATA_DIR, ROOT } from '../../tools/pipeline/config.ts';
import { loadEntries } from '../../tools/content/build.ts';

const STRUCTURES = join(PUBLIC_DATA_DIR, 'structures.json');

test.skipIf(!existsSync(STRUCTURES))('dados reais: os alvos do mouse só mudam de propósito (retrato em alvos.json)', () => {
  const structures = JSON.parse(readFileSync(STRUCTURES, 'utf8')) as Structure[];
  const entries = loadEntries();
  for (const e of entries.values()) expect(lintWording(e), e.key).toEqual([]);
  const r = resolveContent(structures, entries);
  const now: Record<string, number> = {};
  for (const s of structures) {
    const l = r.get(s.id)!.landmark;
    if (l) now[l] = (now[l] ?? 0) + 1;
  }
  // parte reconhecível → nº de estruturas que apontam para ela; regrave com `npm run alvos -- gravar`
  const expected = JSON.parse(readFileSync(join(ROOT, 'tests', 'content', 'alvos.json'), 'utf8'));
  expect(now).toEqual(expected);
});

test('bom saber: campo opcional por problema; sintomas e bom saber somam pelo menos 2', () => {
  const ok = entry('x', { problemas: [{ nome: 'Aneurisma', sintomas: ['Dor no local'], bomSaber: ['Costuma não dar sintomas', 'A ruptura é uma emergência'] }] });
  expect(validateEntry(ok)).toEqual([]);
  expect(lintWording(ok)).toEqual([]);
  // um sintoma só, sem bom saber: pouco
  expect(validateEntry(entry('x', { problemas: [{ nome: 'P', sintomas: ['só um'] }] })).join()).toMatch(/sintomas/);
  // nenhum sintoma: não é um problema que se possa reconhecer
  expect(validateEntry(entry('x', { problemas: [{ nome: 'P', sintomas: [], bomSaber: ['a', 'b'] }] })).join()).toMatch(/sintomas/);
  // bom saber é curto: no máximo 2 itens, sem item vazio
  expect(validateEntry(entry('x', { problemas: [{ nome: 'P', sintomas: ['a', 'b'], bomSaber: ['1', '2', '3'] }] })).join()).toMatch(/bomSaber/);
  expect(validateEntry(entry('x', { problemas: [{ nome: 'P', sintomas: ['a', 'b'], bomSaber: [' '] }] })).join()).toMatch(/bomSaber/);
});

test('redação: observação não fica entre os sintomas, e o bom saber segue as mesmas regras', () => {
  const bad = (sintoma: string) => lintWording(entry('x', { problemas: [{ nome: 'P', sintomas: [sintoma, 'Dor'] }] })).join();
  expect(bad('Costuma não dar sintomas')).toMatch(/bom saber/i);
  expect(bad('Desmaio; é uma emergência')).toMatch(/bom saber/i);
  expect(bad('Melhora sozinha em alguns dias')).toMatch(/bom saber/i);
  expect(bad('Às vezes não dá sintoma nenhum')).toMatch(/bom saber/i);
  // como o sintoma se comporta continua sendo sintoma
  expect(bad('Melhora com o repouso')).toBe('');
  expect(bad('Dedos que se dobram sozinhos')).toBe('');
  expect(lintWording(entry('x', { problemas: [{ nome: 'P', sintomas: ['a', 'b'], bomSaber: ['Atinge 30% das pessoas'] }] })).join()).toMatch(/número/);
  expect(lintWording(entry('x', { problemas: [{ nome: 'P', sintomas: ['a', 'b'], bomSaber: ['Tome um remédio'] }] })).join()).toMatch(/tratamento/);
});

test('alerta obrigatório: condição que é emergência pelo nome não passa sem a linha de alerta', () => {
  const com = (nome: string, bomSaber?: string[]) => lintWording(entry('x', { problemas: [{ nome, sintomas: ['a', 'b'], bomSaber }] })).join();
  expect(com('AVC isquêmico (derrame por entupimento)')).toMatch(/falta o alerta/);
  expect(com('Lesão por AVC')).toMatch(/falta o alerta/);
  expect(com('Meningite')).toMatch(/falta o alerta/);
  expect(com('Trombose venosa profunda (coágulo na veia)')).toMatch(/falta o alerta/);
  expect(com('Descolamento de retina', ['Costuma não doer'])).toMatch(/falta o alerta/); // observação qualquer não vale como alerta
  expect(com('Gravidez ectópica (fora do útero)')).toMatch(/falta o alerta/);
  expect(com('Torção do ovário')).toMatch(/falta o alerta/);
  expect(com('Gravidez ectópica (fora do útero)', ['É uma emergência'])).toBe('');
  expect(com('Meningite', ['É uma emergência'])).toBe('');
  expect(com('Apendicite', ['Precisa de avaliação médica rápida'])).toBe('');
  expect(com('Doença das coronárias e infarto', ['O infarto é uma emergência'])).toBe('');
  // nomes que só contêm a palavra de passagem, ou condições crônicas, não são obrigados
  expect(com('Inflamação da membrana (como pleurite, peritonite ou meningite)')).toBe('');
  expect(com('Tromboflebite (inflamação com coágulo)')).toBe('');
  expect(com('Asma')).toBe('');
});
