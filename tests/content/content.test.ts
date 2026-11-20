import { test, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PUBLIC_DATA_DIR } from '../../tools/pipeline/config.ts';
import { baseKey, validateEntry, type Entry } from '../../tools/content/schema.ts';
import { resolveContent } from '../../tools/content/resolve.ts';
import { loadEntries } from '../../tools/content/build.ts';
import type { Layer, Structure } from '../../tools/pipeline/types.ts';

const entry = (key: string, extra: Partial<Entry> = {}): Entry => ({
  key, nome: key, funcao: 'Faz algo.', oQueFaz: 'Explica.', problemas: [{ nome: 'Problema', sintomas: ['a', 'b'] }], revisado: false, ...extra,
});

test('esquema: aceita ficha válida e aponta cada defeito', () => {
  expect(validateEntry(entry('liver'))).toEqual([]);
  expect(validateEntry(entry('x', { problemas: [] })).join()).toMatch(/problemas/);
  expect(validateEntry(entry('x', { problemas: [{ nome: 'P', sintomas: ['só um'] }] })).join()).toMatch(/sintomas/);
  expect(validateEntry(entry('x', { problemas: [{ nome: 'P', sintomas: ['a', ' '] }] })).join()).toMatch(/sintoma vazio/);
  expect(validateEntry(entry('x', { funcao: 'x'.repeat(161) })).join()).toMatch(/funcao/);
  expect(validateEntry(entry('x', { oQueFaz: 'x'.repeat(421) })).join()).toMatch(/oQueFaz/);
  expect(validateEntry(entry('x', { revisado: true })).join()).toMatch(/revisado/);
  expect(validateEntry({ key: 'x' }).length).toBeGreaterThan(0);
});

// estruturas sintéticas no formato do pipeline
let n = 0;
const st = (base: string, layer: Layer, parent: string | null, extra: Partial<Structure> = {}): Structure => {
  const side = extra.side ?? null;
  const id = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + (side ? `-${side}` : '') + (extra.isGroup ? '-g' : '');
  n++;
  return {
    sourceKey: id, rawName: base, display: base, base, system: 'visceral', layer, tissue: 'organ', side, isVariant: false, attachment: null,
    isGroup: false, parent, children: [], bbox: null, center: null, tris: 1, hasUV: false, license: 'x', nonCommercial: false, chunk: 'c', lods: [1], ...extra, id,
  } as Structure;
};

test('herança: ficha própria → regra de órgão → ancestral → reserva da camada; referências isentas', () => {
  const s = [
    st('Aorta', 'arteries', null, { isGroup: true }),
    st('Common hepatic artery', 'arteries', 'aorta-g'),
    st('Brain', 'brain', null, { isGroup: true }),
    st('Parietal lobe', 'brain', 'brain-g', { isGroup: true }),
    st('Angular gyrus', 'brain', 'parietal-lobe-g', { side: 'l' }),
    st('Liver', 'organs', null),
    st('Posterior segment of liver (I)', 'organs', 'liver'),
    st('Digital nerve', 'nerves', null),
    st('Median plane', 'references', null),
    st('Femur', 'skeleton', null, { side: 'l' }),
    st('Femur', 'skeleton', null, { side: 'r' }),
    st('Biceps brachii muscle', 'attachments', 'femur-l', { attachment: 'insertion', side: 'l', id: 'x' }),
  ];
  const entries = new Map(['liver', 'brain', 'femur', 'aorta', 'biceps-brachii-muscle', '@nerves', '@arteries', '@brain', '@organs', '@skeleton', '@attachments'].map((k) => [k, entry(k)]));
  const r = resolveContent(s, entries);

  expect(r.get('common-hepatic-artery')).toEqual({ own: null, inherit: 'liver', via: 'orgao', landmark: 'aorta-g' });
  expect(r.get('angular-gyrus-l')).toEqual({ own: null, inherit: 'brain', via: 'ancestral', landmark: 'brain-g' });
  expect(r.get('posterior-segment-of-liver-i')).toEqual({ own: null, inherit: 'liver', via: 'ancestral', landmark: 'liver' });
  expect(r.get('liver')).toEqual({ own: 'liver', inherit: 'liver', via: 'propria', landmark: 'liver' });
  expect(r.get('digital-nerve')).toEqual({ own: null, inherit: '@nerves', via: 'camada', landmark: null });
  expect(r.get('median-plane')).toEqual({ own: null, inherit: '', via: 'isenta', landmark: null });
  expect(r.get('femur-l')!.own).toBe('femur');
  expect(r.get('femur-r')!.own).toBe('femur'); // esquerdo e direito compartilham
  // área de fixação: herda a ficha do músculo, pertence ao osso em que está, e nunca é ficha própria
  const att = [...r].find(([id]) => id.startsWith('biceps'))![1];
  expect(att).toEqual({ own: null, inherit: 'biceps-brachii-muscle', via: 'ancestral', landmark: 'femur-l' });
});

test('herança: reserva de camada ausente é erro explícito', () => {
  expect(() => resolveContent([st('Digital nerve', 'nerves', null)], new Map())).toThrow(/@nerves/);
});

const dataFile = join(PUBLIC_DATA_DIR, 'structures.json');
test.skipIf(!existsSync(dataFile))('cobertura nos dados reais: 100% das estruturas chegam a um problema com sintomas', () => {
  const structures = JSON.parse(readFileSync(dataFile, 'utf8')) as Structure[];
  const entries = loadEntries();
  for (const e of entries.values()) expect(validateEntry(e), e.key).toEqual([]);
  // toda chave de ficha existe nos dados
  const keys = new Set(structures.filter((x) => !x.attachment).map(baseKey));
  for (const k of entries.keys()) if (!k.startsWith('@')) expect(keys.has(k), `chave sem estrutura: ${k}`).toBe(true);

  const r = resolveContent(structures, entries);
  const counts: Record<string, number> = {};
  for (const x of structures) {
    if (x.isGroup) continue;
    const res = r.get(x.id)!;
    counts[res.via] = (counts[res.via] ?? 0) + 1;
    if (x.layer === 'references') {
      expect(res.via).toBe('isenta'); // isenção nomeada: planos e linhas não são partes do corpo
      continue;
    }
    const e = entries.get(res.inherit);
    expect(e, `${x.id} → ${res.inherit}`).toBeDefined();
    const first = e!.problemas[0]!;
    expect(first.sintomas.length).toBeGreaterThanOrEqual(1);
    expect(first.sintomas.length + (first.bomSaber?.length ?? 0)).toBeGreaterThanOrEqual(2);
  }
  console.log('cobertura por via:', JSON.stringify(counts));
  expect(counts.isenta).toBe(structures.filter((x) => !x.isGroup && x.layer === 'references').length);
});

test('regra de órgão não casa pedaços de palavra (epigástrica ≠ gástrica; suprarrenal ≠ renal)', () => {
  const s = [
    st('Superior epigastric veins', 'veins', null),
    st('Left gastric artery', 'arteries', null),
    st('Suprarenal vein', 'veins', null),
    st('Left renal artery', 'arteries', null),
    st('Gastroduodenal artery', 'arteries', null),
  ];
  const entries = new Map(['stomach', 'kidney', '@veins', '@arteries'].map((k) => [k, entry(k)]));
  const r = resolveContent(s, entries);
  expect(r.get('superior-epigastric-veins')!.inherit).toBe('@veins');
  expect(r.get('left-gastric-artery')!.inherit).toBe('stomach');
  expect(r.get('suprarenal-vein')!.inherit).toBe('@veins');
  expect(r.get('left-renal-artery')!.inherit).toBe('kidney');
  expect(r.get('gastroduodenal-artery')!.inherit).toBe('stomach');
});

test('em vasos e nervos, ramo não é parte: o ramo de um tronco com ficha não sobe para o tronco', () => {
  const s = [
    st('Aorta', 'arteries', null, { isGroup: true }),
    st('Abdominal aorta', 'arteries', 'aorta-g'),
    st('Left renal artery', 'arteries', 'abdominal-aorta'),
    st('Femoral artery', 'arteries', null, { side: 'l' }),
    st('Popliteal artery', 'arteries', 'femoral-artery-l', { side: 'l' }),
    st('Dorsalis pedis artery', 'arteries', 'popliteal-artery-l', { side: 'l' }),
    st('Liver', 'organs', null),
    st('Posterior segment of liver (I)', 'organs', 'liver'),
  ];
  const entries = new Map(['aorta', 'femoral-artery', 'kidney', 'liver', '@arteries', '@organs'].map((k) => [k, entry(k)]));
  const r = resolveContent(s, entries);
  // parte direta de um grupo com ficha: pertence a ele
  expect(r.get('abdominal-aorta')).toEqual({ own: null, inherit: 'aorta', via: 'ancestral', landmark: 'aorta-g' });
  // ramo de uma artéria: mantém o próprio nome (sem parte reconhecível), mas o conteúdo segue a herança
  expect(r.get('left-renal-artery')).toEqual({ own: null, inherit: 'kidney', via: 'orgao', landmark: null });
  expect(r.get('popliteal-artery-l')).toEqual({ own: null, inherit: 'femoral-artery', via: 'ancestral', landmark: null });
  expect(r.get('dorsalis-pedis-artery-l')!.landmark).toBeNull();
  expect(r.get('femoral-artery-l')!.landmark).toBe('femoral-artery-l');
  // em órgãos, filho de malha continua sendo parte (segmento do fígado)
  expect(r.get('posterior-segment-of-liver-i')!.landmark).toBe('liver');
});
