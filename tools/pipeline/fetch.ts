import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { BRANCH, FBX_DIR_IN_REPO, FBX_FILES, REPO, VENDOR_DIR } from './config.ts';

export interface TreeEntry {
  path: string;
  type: 'blob' | 'tree' | 'commit';
  sha: string;
  size: number;
}

const MAX_ATTEMPTS = 3;

/** SHA-1 de blob git: sha1("blob <len>\0<conteúdo>"). */
export function gitBlobSha1(buf: Buffer): string {
  return createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
}

const FBX_PATHS = new Set(FBX_FILES.map((f) => `${FBX_DIR_IN_REPO}/${f.file}`));
const SINGLE_FILES = new Set([
  'Z-Anatomy PC/Assets/Scripts/Utils/StaticMethods.cs',
  'Z-Anatomy PC/Assets/Scripts/Base/Settings.cs',
  'README.md',
]);

export function selectFiles(tree: TreeEntry[]): TreeEntry[] {
  return tree.filter(
    (e) =>
      e.type === 'blob' &&
      (FBX_PATHS.has(e.path) ||
        SINGLE_FILES.has(e.path) ||
        /^Resources\/Layers\/Collections - [^/]+\.csv$/.test(e.path) ||
        /^Z-Anatomy PC\/Assets\/Definitions\/[^/]+\.txt$/.test(e.path) ||
        /^Resources\/Blender scripts\/[^/]+\.py$/.test(e.path)),
  );
}

function rawUrl(path: string): string {
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  return `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${encoded}`;
}

/** Baixa um arquivo e confere o SHA de blob; tenta até 3 vezes antes de falhar. */
export async function downloadVerified(entry: TreeEntry, destRoot: string): Promise<void> {
  const dest = join(destRoot, entry.path);
  let lastSha = '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const res = await fetch(rawUrl(entry.path));
    if (!res.ok) {
      lastSha = `HTTP ${res.status}`;
      continue;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    lastSha = gitBlobSha1(buf);
    if (lastSha === entry.sha) {
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, buf);
      return;
    }
  }
  throw new Error(`SHA divergente para ${entry.path} após ${MAX_ATTEMPTS} tentativas (esperado ${entry.sha}, obtido ${lastSha})`);
}

function isUpToDate(entry: TreeEntry, destRoot: string): boolean {
  const dest = join(destRoot, entry.path);
  return existsSync(dest) && gitBlobSha1(readFileSync(dest)) === entry.sha;
}

async function fetchTree(): Promise<TreeEntry[]> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'User-Agent': 'atlas-anatomia-3d-pipeline' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`, { headers });
  if (!res.ok) throw new Error(`Falha ao listar a árvore do GitHub: HTTP ${res.status}`);
  const json = (await res.json()) as { tree: TreeEntry[]; truncated: boolean };
  if (json.truncated) throw new Error('Árvore do GitHub veio truncada');
  return json.tree;
}

export async function fetchAll(opts: { concurrency?: number; destRoot?: string } = {}): Promise<{ downloaded: number; skipped: number }> {
  const destRoot = opts.destRoot ?? VENDOR_DIR;
  const wanted = selectFiles(await fetchTree());
  const missing = wanted.filter((e) => !isUpToDate(e, destRoot));
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < missing.length) {
      const entry = missing[next++]!;
      await downloadVerified(entry, destRoot);
      done++;
      if (done % 250 === 0 || entry.path.endsWith('.fbx')) console.log(`  [${done}/${missing.length}] ${entry.path}`);
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency ?? 8 }, worker));
  return { downloaded: missing.length, skipped: wanted.length - missing.length };
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}`) {
  fetchAll().then((r) => console.log(`downloaded: ${r.downloaded}, skipped: ${r.skipped}`));
}
