// Ler e gravar PNG de 8 bits sem dependência nova (só zlib do Node).
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';

const CANAIS: Record<number, number> = { 0: 1, 2: 3, 4: 2, 6: 4 }; // cinza, RGB, cinza+alfa, RGBA

/** Lê um PNG de 8 bits (cinza, RGB ou RGBA, sem entrelaçamento) e devolve a luminância 0–1 de cada pixel. */
export function readPngLuma(path: string): { w: number; h: number; lum: Float32Array } {
  const buf = readFileSync(path);
  let p = 8;
  let ihdr: Buffer | null = null;
  const idat: Buffer[] = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') ihdr = data;
    if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  if (!ihdr) throw new Error(`${path}: não é um PNG (sem IHDR)`);
  const w = ihdr.readUInt32BE(0);
  const h = ihdr.readUInt32BE(4);
  const ch = CANAIS[ihdr[9]!];
  if (ihdr[8] !== 8 || ihdr[12] !== 0 || !ch) throw new Error(`${path}: só PNG de 8 bits sem entrelaçamento (cinza, RGB ou RGBA)`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]!;
    const row = y * stride;
    const src = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[row + x - ch]! : 0;
      const b = y ? px[row - stride + x]! : 0;
      const c = x >= ch && y ? px[row - stride + x - ch]! : 0;
      let v = raw[src + x]!;
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[row + x] = v & 255;
    }
  }
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * ch;
    lum[i] = ch >= 3 ? (0.299 * px[o]! + 0.587 * px[o + 1]! + 0.114 * px[o + 2]!) / 255 : px[o]! / 255;
  }
  return { w, h, lum };
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** Grava um PNG em tons de cinza de 8 bits. Cada linha usa o filtro "Sub", que comprime bem sombreados suaves. */
export function writePngGray(path: string, w: number, h: number, lum: Float32Array): void {
  const raw = Buffer.alloc(h * (w + 1));
  for (let y = 0; y < h; y++) {
    const o = y * (w + 1);
    raw[o] = 1;
    let prev = 0;
    for (let x = 0; x < w; x++) {
      const v = Math.round(Math.min(1, Math.max(0, lum[y * w + x]!)) * 255);
      raw[o + 1 + x] = (v - prev) & 255;
      prev = v;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // 8 bits
  ihdr[9] = 0; // tons de cinza
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
