import { test, expect, vi, afterEach } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gitBlobSha1, selectFiles, downloadVerified, type TreeEntry } from '../../tools/pipeline/fetch.ts';

afterEach(() => vi.unstubAllGlobals());

test('gitBlobSha1 bate com git hash-object', () => {
  expect(gitBlobSha1(Buffer.from('hello\n'))).toBe('ce013625030ba8dba906f756967f9e9ca394464a');
});

test('selectFiles pega os 9 FBX, CSVs e definições e ignora o resto', () => {
  const tree: TreeEntry[] = [
    { path: 'Resources/Models/FBX/LymphoidOrgans100.fbx', type: 'blob', sha: 'a', size: 1 },
    { path: 'Z-Anatomy PC/Assets/Models/1.0 Models/LymphoidOrgans100.fbx', type: 'blob', sha: 'b', size: 1 },
    { path: 'Resources/Layers/Collections - Skin.csv', type: 'blob', sha: 'c', size: 1 },
    { path: 'Z-Anatomy PC/Assets/Definitions/Liver.txt', type: 'blob', sha: 'd', size: 1 },
    { path: 'Z-Anatomy PC/Assets/Models/Gizmos/gizmo.fbx', type: 'blob', sha: 'e', size: 1 },
    { path: 'Resources/Models/FBX', type: 'tree', sha: 'f', size: 0 },
  ];
  expect(selectFiles(tree).map((e) => e.sha)).toEqual(['a', 'c', 'd']);
});

test('download rebaixa arquivo com SHA divergente', async () => {
  const good = Buffer.from('conteudo certo\n');
  const bad = Buffer.from('corrompido');
  const responses = [bad, good];
  const fetchMock = vi.fn(async () => new Response(responses.shift()!));
  vi.stubGlobal('fetch', fetchMock);
  const dir = mkdtempSync(join(tmpdir(), 'atlas-fetch-'));
  const entry: TreeEntry = { path: 'Resources/Layers/x.csv', type: 'blob', sha: gitBlobSha1(good), size: good.length };

  await downloadVerified(entry, dir);

  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(readFileSync(join(dir, entry.path)).equals(good)).toBe(true);
});

test('download desiste após 3 tentativas corrompidas', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(Buffer.from('sempre errado'))));
  const dir = mkdtempSync(join(tmpdir(), 'atlas-fetch-'));
  const entry: TreeEntry = { path: 'a.txt', type: 'blob', sha: '0'.repeat(40), size: 1 };
  await expect(downloadVerified(entry, dir)).rejects.toThrow(/SHA/);
});
