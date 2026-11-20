import { BUDGET, EXPECTED_STRUCTURES } from './config.ts';
import type { ChunkReport } from './optimize.ts';
import type { Manifest, Structure } from './types.ts';

export type { Manifest };

const MB = (b: number) => `${(b / 1e6).toFixed(1)} MB`;

export function buildManifest(structures: Structure[], report: ChunkReport[]): Manifest {
  const layerOf = new Map(structures.filter((s) => s.chunk).map((s) => [s.chunk, s.layer]));
  /** Chunk em que todas as peças são do mesmo corpo. */
  const sexOfChunk = (name: string) => {
    const sexes = new Set(structures.filter((s) => s.chunk === name).map((s) => s.sex));
    return sexes.size === 1 ? [...sexes][0] : undefined;
  };
  const names = [...new Set(report.map((r) => r.chunk))].sort();
  const chunks = names.map((name) => ({
    name,
    layer: layerOf.get(name)!,
    ...(sexOfChunk(name) ? { sex: sexOfChunk(name)! } : {}),
    lods: report.filter((r) => r.chunk === name).map(({ chunk: _c, ...rest }) => rest).sort((a, b) => a.lod - b.lod),
  }));
  return {
    chunks,
    totalBytes: report.reduce((a, r) => a + r.bytes, 0),
    lod0Bytes: report.filter((r) => r.lod === 0).reduce((a, r) => a + r.bytes, 0),
  };
}

/** Erros que reprovam o pipeline. Orçamento de bytes nunca é erro (site local, qualidade Ultra). */
export function validate(structures: Structure[], _manifest: Manifest, expected = EXPECTED_STRUCTURES): string[] {
  const errors: string[] = [];
  const real = structures.filter((s) => !s.isGroup);
  const diff = Math.abs(real.length - expected) / expected;
  if (diff > 0.01) errors.push(`Contagem de estruturas ${real.length} difere de ${expected} em ${(diff * 100).toFixed(1)}% (> 1%)`);

  const labels = structures.filter((s) => /\.(j|i)$/.test(s.rawName));
  if (labels.length) errors.push(`${labels.length} rótulos (.j/.i) entre as estruturas: ${labels.slice(0, 5).map((s) => s.rawName).join(', ')}`);

  const seen = new Set<string>();
  const dups = new Set<string>();
  for (const s of structures) (seen.has(s.id) ? dups : seen).add(s.id);
  if (dups.size) errors.push(`${dups.size} ids duplicados: ${[...dups].slice(0, 5).join(', ')}`);

  const noChunk = real.filter((s) => !s.chunk);
  if (noChunk.length) errors.push(`${noChunk.length} estruturas sem chunk: ${noChunk.slice(0, 5).map((s) => s.id).join(', ')}`);
  return errors;
}

export function warnings(manifest: Manifest): string[] {
  const w: string[] = [];
  if (manifest.lod0Bytes > BUDGET.lod0LimitBytes) w.push(`LOD0 total ${MB(manifest.lod0Bytes)} acima do limite de 70 MB`);
  else if (manifest.lod0Bytes > BUDGET.lod0TargetBytes) w.push(`LOD0 total ${MB(manifest.lod0Bytes)} acima do alvo de 40 MB`);
  for (const c of manifest.chunks) {
    const lod0 = c.lods.find((l) => l.lod === 0);
    if (lod0 && (lod0.bytes < BUDGET.chunkMinBytes || lod0.bytes > BUDGET.chunkMaxBytes))
      w.push(`Chunk ${c.name} com ${MB(lod0.bytes)} (LOD0) fora de 1–6 MB`);
    const lod2 = c.lods.find((l) => l.lod === 2);
    if (lod2 && lod2.ratio > BUDGET.lod2MaxRatio)
      w.push(`Chunk ${c.name}: LOD2 ficou em ${(lod2.ratio * 100).toFixed(0)}% do LOD0 (> 30%)`);
  }
  return w;
}

export function renderReport(structures: Structure[], manifest: Manifest, errors: string[], warns: string[], expected = EXPECTED_STRUCTURES): string {
  const real = structures.filter((s) => !s.isGroup);
  const lines: string[] = ['# Relatório de assets', '', `Gerado em ${new Date().toISOString()}`, ''];
  lines.push(`- Estruturas: **${real.length}** (esperado ${expected}; ${real.filter((s) => s.sex === 'f').length} só do corpo feminino, ${real.filter((s) => s.sex === 'm').length} só do masculino) · grupos: ${structures.length - real.length}`);
  lines.push(`- Triângulos (LOD0): ${real.reduce((a, s) => a + (s.lods[0] ?? s.tris), 0).toLocaleString('pt-BR')}`);
  lines.push(`- Download LOD0: **${MB(manifest.lod0Bytes)}** · todos os LODs: ${MB(manifest.totalBytes)}`);
  lines.push(`- Estruturas não comerciais: ${real.filter((s) => s.nonCommercial).map((s) => s.id).join(', ') || 'nenhuma'}`);
  lines.push('- Rim "lissiecowley" (CC BY-NC 4.0): não identificado como objeto separado nos FBX do GitHub.', '');

  lines.push('## Erros', '', ...(errors.length ? errors.map((e) => `- ❌ ${e}`) : ['- nenhum']), '');
  lines.push('## Avisos', '', ...(warns.length ? warns.map((e) => `- ⚠️ ${e}`) : ['- nenhum']), '');

  lines.push('## Chunks', '', '| Chunk | Camada | LOD | Arquivo | Tamanho | Triângulos | % do LOD0 |', '|---|---|---|---|---|---|---|');
  // o LOD0 somado acima inclui os chunks femininos, que só são baixados no corpo feminino
  for (const c of manifest.chunks)
    for (const l of c.lods)
      lines.push(`| ${c.name} | ${c.layer} | ${l.lod} | ${l.file} | ${MB(l.bytes)} | ${l.tris.toLocaleString('pt-BR')} | ${(l.ratio * 100).toFixed(0)}% |`);
  lines.push('');

  const counts = new Map<string, number>();
  for (const s of real) {
    const k = `| ${s.system} | ${s.layer} | ${s.tissue} |`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  lines.push('## Sistema × camada × tecido', '', '| Sistema | Camada | Tecido | Estruturas |', '|---|---|---|---|');
  for (const [k, v] of [...counts].sort(([a], [b]) => a.localeCompare(b))) lines.push(`${k} ${v} |`);
  lines.push('');
  return lines.join('\n');
}
