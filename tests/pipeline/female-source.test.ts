import { afterEach, expect, test, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchFemale, HRA_SOURCES, hraUrl, type HraSource } from '../../tools/pipeline/female/source.ts';
import { FEMALE_PIECES } from '../../tools/pipeline/female/table.ts';

afterEach(() => vi.unstubAllGlobals());
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

test('a lista de origem cobre exatamente os arquivos que a tabela usa', () => {
  expect(HRA_SOURCES.map((s) => s.file).sort()).toEqual([...new Set(FEMALE_PIECES.map((p) => p.file))].sort());
  for (const s of HRA_SOURCES) expect(s.sha256).toMatch(/^[0-9a-f]{64}$/);
});

test('o endereço segue o padrão da biblioteca da HRA', () => {
  expect(hraUrl(HRA_SOURCES.find((s) => s.file === '3d-vh-f-ovary-l.glb')!)).toBe(
    'https://cdn.humanatlas.io/digital-objects/ref-organ/ovary-female-left/latest/assets/3d-vh-f-ovary-l.glb',
  );
});

test('baixa o que falta, confere a soma e não baixa de novo o que já está certo', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hra-'));
  const a = Buffer.from('conteúdo A');
  const b = Buffer.from('conteúdo B');
  const sources: HraSource[] = [
    { file: 'a.glb', folder: 'a-female', sha256: sha(a) },
    { file: 'b.glb', folder: 'b-female', sha256: sha(b) },
  ];
  writeFileSync(join(dir, 'a.glb'), a); // já está lá e confere
  const fetchMock = vi.fn(async (_url: string) => new Response(b));
  vi.stubGlobal('fetch', fetchMock);
  expect(await fetchFemale({ destDir: dir, sources })).toEqual({ downloaded: 1, skipped: 1 });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(String(fetchMock.mock.calls[0]![0])).toContain('/b-female/latest/assets/b.glb');
  expect(readFileSync(join(dir, 'b.glb')).equals(b)).toBe(true);
});

test('recusa um arquivo diferente do conferido (a origem mudou)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hra-'));
  vi.stubGlobal('fetch', vi.fn(async () => new Response(Buffer.from('outro conteúdo'))));
  await expect(fetchFemale({ destDir: dir, sources: [{ file: 'a.glb', folder: 'a-female', sha256: sha(Buffer.from('esperado')) }] })).rejects.toThrow(/a\.glb.*mudou/);
  expect(existsSync(join(dir, 'a.glb'))).toBe(false);
});
