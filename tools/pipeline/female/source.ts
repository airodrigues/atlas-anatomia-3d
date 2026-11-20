/**
 * Arquivos de origem das peças femininas: HRA 3D Reference Object Library (HuBMAP), CC BY 4.0.
 * https://humanatlas.io/3d-reference-library
 * A soma SHA-256 é a dos arquivos usados no encaixe: se a origem mudar, o pipeline para em vez de encaixar outra malha.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface HraSource {
  file: string;
  /** Pasta do órgão na biblioteca. */
  folder: string;
  sha256: string;
}

export const HRA_SOURCES: HraSource[] = [
  { file: '3d-vh-f-uterus.glb', folder: 'uterus-female', sha256: '41014d2b222c2dbbe8d1cc38206b0099ce76d79659a9fdea9f28b8c7d669b864' },
  { file: '3d-vh-f-ovary-l.glb', folder: 'ovary-female-left', sha256: 'defd5cdc4b053b4e92193c5864bab2abae1807864ffde8bde7a7cb57f4736609' },
  { file: '3d-vh-f-ovary-r.glb', folder: 'ovary-female-right', sha256: '381df741bf3d2511716e68db3ff70d94c0eda770d28a503af2d9fcb7b65113f8' },
  { file: '3d-vh-f-fallopian-tube-l.glb', folder: 'fallopian-tube-female-left', sha256: '34817c498e038b599b338f8a35e6c1b3cbda576255c4f2ecca6d9efdebac6c15' },
  { file: '3d-vh-f-fallopian-tube-r.glb', folder: 'fallopian-tube-female-right', sha256: 'eec911de07307d1a27cfe27c939e3f3562590e5c419e27decaf3b1d7b13ab038' },
  { file: '3d-vh-f-mammary-gland-l.glb', folder: 'mammary-gland-female-left', sha256: 'e279f2dacb93d44b59dade4f52ed209ddffc1600f228bd544d464dc50663d7d5' },
  { file: '3d-vh-f-mammary-gland-r.glb', folder: 'mammary-gland-female-right', sha256: '07d176a3a93761e63de47f86628617e763973cb983ce77d92ec62e8f00a1e1db' },
];

export const hraUrl = (s: HraSource): string => `https://cdn.humanatlas.io/digital-objects/ref-organ/${s.folder}/latest/assets/${s.file}`;

const sha256 = (buf: Buffer): string => createHash('sha256').update(buf).digest('hex');

/** Baixa os arquivos que faltam (ou que não conferem) e confere a soma de cada um. */
export async function fetchFemale(opts: { destDir: string; sources?: HraSource[] }): Promise<{ downloaded: number; skipped: number }> {
  const sources = opts.sources ?? HRA_SOURCES;
  let downloaded = 0;
  for (const s of sources) {
    const dest = join(opts.destDir, s.file);
    if (existsSync(dest) && sha256(readFileSync(dest)) === s.sha256) continue;
    const res = await fetch(hraUrl(s), { headers: { 'User-Agent': 'atlas-anatomia-3d-pipeline' } });
    if (!res.ok) throw new Error(`Falha ao baixar ${s.file} da HRA: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (sha256(buf) !== s.sha256) throw new Error(`${s.file}: o arquivo da HRA mudou (soma diferente da conferida); reveja o encaixe antes de atualizar a soma`);
    mkdirSync(opts.destDir, { recursive: true });
    writeFileSync(dest, buf);
    downloaded++;
  }
  return { downloaded, skipped: sources.length - downloaded };
}
