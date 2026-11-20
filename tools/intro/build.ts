// Gera os arquivos da abertura em public/intro/ (não versionados):
//   <figura>.png  — a imagem da figura recortada, reduzida e em tons de cinza (vira partículas no navegador)
//   humano.bin    — 250 mil pontos da pele do atlas (corpo masculino), quantizados (Uint16 × 3 por ponto)
//   humano-f.bin  — o mesmo para o corpo feminino (a figura final é a do corpo que o atlas vai mostrar)
//   manifest.json — caixa de cada figura humana e tamanhos das imagens
//   (a música, musica.mp3, é recortada em seguida por tools/intro/cortar-musica.cjs; ver o comando "intro" em package.json)
// Uso: npx tsx tools/intro/build.ts [--atlas <pasta do atlas>]
//   A pele é lida de <pasta do atlas>/public/models/ (skin.lod0.glb e skin-female.lod0.glb) e o corpo de cada peça
//   de <pasta do atlas>/public/data/structures.json; sem --atlas, a pasta atual.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { seeded } from '../../src/intro/random.ts';
import { FIGURE_OPTS } from '../../src/intro/sampling.ts';
import { readPngLuma, writePngGray } from './png.ts';

const OUT = 'public/intro';
const MAX_SIDE = 1024;
export const HUMAN_POINTS = 250_000;

const FIGURAS: Record<keyof typeof FIGURE_OPTS, string> = {
  celula: 'arte/abertura/1-celula.png',
  peixe: 'arte/abertura/2-peixe.png',
  tetrapode: 'arte/abertura/3-tetrapode.png',
  mamifero: 'arte/abertura/4-mamifero.png',
  ancestral: 'arte/abertura/5-primata.png',
};

/** Recorta na caixa da figura (+2% de margem), zera o fundo e reduz para no máximo MAX_SIDE no lado maior. */
function buildFigure(name: keyof typeof FIGURE_OPTS): { w: number; h: number } {
  const { w, h, lum } = readPngLuma(FIGURAS[name]);
  const limiar = FIGURE_OPTS[name].threshold;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (lum[y * w + x]! > limiar) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) throw new Error(`${FIGURAS[name]}: nenhuma figura acima do limiar ${limiar}`);
  const margem = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
  x0 = Math.max(0, x0 - margem);
  y0 = Math.max(0, y0 - margem);
  x1 = Math.min(w - 1, x1 + margem);
  y1 = Math.min(h - 1, y1 + margem);
  const cw = x1 - x0 + 1;
  const chh = y1 - y0 + 1;
  const k = Math.min(1, MAX_SIDE / Math.max(cw, chh));
  const ow = Math.max(1, Math.round(cw * k));
  const oh = Math.max(1, Math.round(chh * k));
  const out = new Float32Array(ow * oh);
  // redução por média de área (ou cópia direta quando k = 1)
  for (let oy = 0; oy < oh; oy++)
    for (let ox = 0; ox < ow; ox++) {
      const sx0 = x0 + ox / k;
      const sy0 = y0 + oy / k;
      const sx1 = Math.min(x1 + 1, x0 + (ox + 1) / k);
      const sy1 = Math.min(y1 + 1, y0 + (oy + 1) / k);
      let soma = 0;
      let area = 0;
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++)
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          const a = (Math.min(sx + 1, sx1) - Math.max(sx, sx0)) * (Math.min(sy + 1, sy1) - Math.max(sy, sy0));
          soma += lum[sy * w + sx]! * a;
          area += a;
        }
      const v = area > 0 ? soma / area : 0;
      out[oy * ow + ox] = v > limiar * 0.5 ? v : 0; // fundo em preto puro comprime melhor e não vira ponto
    }
  writePngGray(join(OUT, `${name}.png`), ow, oh, out);
  return { w: ow, h: oh };
}

type Corpo = 'm' | 'f';
const ARQUIVO_HUMANO: Record<Corpo, string> = { m: 'humano.bin', f: 'humano-f.bin' };

/**
 * Sorteia pontos na pele do atlas, na proporção da área dos triângulos, e grava quantizado.
 * Entram as peças de pele que existem no corpo pedido: as sem marca de sexo e as do próprio corpo.
 */
async function buildHuman(atlasDir: string, corpo: Corpo): Promise<{ count: number; min: number[]; max: number[] }> {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const estruturas = JSON.parse(readFileSync(join(atlasDir, 'public/data/structures.json'), 'utf8')) as { id: string; sex?: Corpo }[];
  const sexo = new Map(estruturas.filter((e) => e.sex).map((e) => [e.id, e.sex!]));
  const arquivos = corpo === 'f' ? ['skin.lod0.glb', 'skin-female.lod0.glb'] : ['skin.lod0.glb'];
  const tris: number[] = []; // 9 números por triângulo, em coordenadas do atlas
  const acumulada: number[] = [];
  let total = 0;
  const v = [0, 0, 0];
  const mundo = (m: ArrayLike<number>, p: number[]): [number, number, number] => [
    m[0]! * p[0]! + m[4]! * p[1]! + m[8]! * p[2]! + m[12]!,
    m[1]! * p[0]! + m[5]! * p[1]! + m[9]! * p[2]! + m[13]!,
    m[2]! * p[0]! + m[6]! * p[1]! + m[10]! * p[2]! + m[14]!,
  ];
  const nos = (await Promise.all(arquivos.map((a) => io.read(join(atlasDir, 'public/models', a))))).flatMap((doc) => doc.getRoot().listNodes());
  for (const node of nos) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const s = sexo.get(node.getName());
    if (s && s !== corpo) continue; // peça do outro corpo
    const m = node.getWorldMatrix() as unknown as ArrayLike<number>;
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const idx = prim.getIndices();
      const n = idx ? idx.getCount() : pos.getCount();
      for (let i = 0; i + 2 < n; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => mundo(m, pos.getElement(idx ? idx.getScalar(i + k) : i + k, v) as number[])) as [[number, number, number], [number, number, number], [number, number, number]];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
        const area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
        if (area <= 0) continue;
        tris.push(...a, ...b, ...c);
        total += area;
        acumulada.push(total);
      }
    }
  }
  if (!acumulada.length) throw new Error('a pele do atlas não tem triângulos');
  const rand = seeded(4242);
  const pts = new Float32Array(HUMAN_POINTS * 3);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let n = 0; n < HUMAN_POINTS; n++) {
    const alvo = rand() * total;
    let lo = 0;
    let hi = acumulada.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (acumulada[mid]! < alvo) lo = mid + 1;
      else hi = mid;
    }
    const t = lo * 9;
    let r1 = rand();
    let r2 = rand();
    if (r1 + r2 > 1) {
      r1 = 1 - r1;
      r2 = 1 - r2;
    }
    for (let k = 0; k < 3; k++) {
      const p = tris[t + k]! + (tris[t + 3 + k]! - tris[t + k]!) * r1 + (tris[t + 6 + k]! - tris[t + k]!) * r2;
      pts[n * 3 + k] = p;
      if (p < min[k]!) min[k] = p;
      if (p > max[k]!) max[k] = p;
    }
  }
  const q = new Uint16Array(HUMAN_POINTS * 3);
  for (let i = 0; i < q.length; i++) {
    const k = i % 3;
    q[i] = Math.round(((pts[i]! - min[k]!) / (max[k]! - min[k]!)) * 65535);
  }
  writeFileSync(join(OUT, ARQUIVO_HUMANO[corpo]), Buffer.from(q.buffer));
  return { count: HUMAN_POINTS, min, max };
}

const args = process.argv.slice(2);
const atlasDir = args.includes('--atlas') ? args[args.indexOf('--atlas') + 1]! : '.';
mkdirSync(OUT, { recursive: true });
const figuras: Record<string, { w: number; h: number }> = {};
for (const nome of Object.keys(FIGURAS) as (keyof typeof FIGURE_OPTS)[]) figuras[nome] = buildFigure(nome);
const humano = await buildHuman(atlasDir, 'm');
const humanoF = await buildHuman(atlasDir, 'f');
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ humano, humanoF, figuras }));
let total = 0;
for (const f of [...Object.keys(FIGURAS).map((n) => `${n}.png`), 'humano.bin', 'humano-f.bin', 'manifest.json']) {
  const bytes = statSync(join(OUT, f)).size;
  if (f.endsWith('.png')) total += bytes;
  console.log(`${f.padEnd(16)} ${(bytes / 1024).toFixed(0).padStart(6)} kB`);
}
console.log(`figuras, total: ${(total / 1024).toFixed(0)} kB (orçamento 1536 kB) · humano: altura ${(humano.max[1]! - humano.min[1]!).toFixed(2)} m`);
