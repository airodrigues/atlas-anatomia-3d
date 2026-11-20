import { gauss, seeded } from './random.ts';

/**
 * Formas feitas por código. Cada função devolve um Float32Array com 4 números por ponto: x, y, z, brilho (0–1).
 * A mesma semente dá sempre os mesmos pontos.
 */

/** Direção uniforme na esfera. */
function direction(r: () => number): [number, number, number] {
  const u = r() * 2 - 1;
  const th = r() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return [s * Math.cos(th), u, s * Math.sin(th)];
}

/** Nuvem de gás: vários grumos + névoa difusa, achatada. */
export function nuvem(count: number, seed: number): Float32Array {
  const r = seeded(seed);
  const out = new Float32Array(count * 4);
  const grumos = Array.from({ length: 16 }, () => ({ x: gauss(r) * 1.25, y: gauss(r) * 0.5, z: gauss(r) * 1.0, s: 0.25 + r() * 0.5, w: 0.4 + r() }));
  const soma = grumos.reduce((a, g) => a + g.w, 0);
  for (let i = 0; i < count; i++) {
    let x: number, y: number, z: number;
    if (r() < 0.28) {
      x = gauss(r) * 1.9;
      y = gauss(r) * 0.8;
      z = gauss(r) * 1.5;
    } else {
      let pick = r() * soma;
      let g = grumos[0]!;
      for (const c of grumos) {
        pick -= c.w;
        if (pick <= 0) {
          g = c;
          break;
        }
      }
      x = g.x + gauss(r) * g.s;
      y = g.y + gauss(r) * g.s * 0.7;
      z = g.z + gauss(r) * g.s;
    }
    out.set([x, y, z, 0.15 + r() * 0.6], i * 4);
  }
  return out;
}

/** Raio da estrela, em unidades de cena. */
export const STAR_RADIUS = 0.72;

/** Estrela: casca brilhante, miolo e coroa. */
export function estrela(count: number, seed: number): Float32Array {
  const r = seeded(seed);
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const [dx, dy, dz] = direction(r);
    const tipo = r();
    let rad: number, b: number;
    if (tipo < 0.5) {
      rad = STAR_RADIUS * (0.96 + r() * 0.05);
      b = 0.6 + r() * 0.4;
    } else if (tipo < 0.8) {
      rad = STAR_RADIUS * Math.cbrt(r()) * 0.95;
      b = 0.5 + r() * 0.5;
    } else {
      rad = STAR_RADIUS * (1.02 - Math.log(1 - r() * 0.98) * 0.16);
      b = 0.12 + r() * 0.25;
    }
    out.set([dx * rad, dy * rad, dz * rad, b], i * 4);
  }
  return out;
}

/** O que sobra da explosão: casca ondulada e centrada, com filamentos brilhantes, e destroços no interior. */
export function remanescente(count: number, seed: number): Float32Array {
  const r = seeded(seed);
  const out = new Float32Array(count * 4);
  // ondulações: várias ondas na direção, positivas e negativas, para a casca não puxar para um lado só
  const ondas = Array.from({ length: 9 }, () => ({ d: direction(r), f: 2 + r() * 5, fase: r() * 6.28, a: 0.05 + r() * 0.07 }));
  for (let i = 0; i < count; i++) {
    const [dx, dy, dz] = direction(r);
    let onda = 0;
    let filamento = 0;
    for (const o of ondas) {
      const dot = dx * o.d[0] + dy * o.d[1] + dz * o.d[2];
      onda += o.a * Math.sin(dot * o.f + o.fase);
      filamento = Math.max(filamento, Math.abs(Math.sin(dot * (o.f + 5) + o.fase)) ** 18); // faixas finas e brilhantes
    }
    const interno = r() < 0.22;
    const casca = 2.3 * (1 + onda);
    // os pontos dos filamentos ficam colados na casca; os outros formam uma névoa mais grossa
    const rad = interno ? casca * Math.cbrt(r()) * 0.92 : casca * (1 + gauss(r) * (filamento > 0.3 ? 0.012 : 0.05));
    const b = interno ? 0.1 + r() * 0.3 : Math.min(1, 0.3 + 0.6 * filamento + r() * 0.2);
    out.set([dx * rad, dy * rad, dz * rad, b], i * 4);
  }
  return out;
}

/** Disco de poeira em volta do Sol recém-nascido: fino, com braços suaves e concentração no centro. */
export function disco(count: number, seed: number): Float32Array {
  const r = seeded(seed);
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    if (r() < 0.16) {
      // o Sol: bola compacta no centro
      const [dx, dy, dz] = direction(r);
      const rad = 0.17 * Math.cbrt(r());
      out.set([dx * rad, dy * rad, dz * rad, 0.75 + r() * 0.25], i * 4);
      continue;
    }
    const rad = 0.3 + 2.5 * Math.pow(r(), 0.75);
    // braços: os pontos se juntam em torno de duas espirais
    const braco = Math.floor(r() * 2) * Math.PI;
    const ang = braco + rad * 1.9 + gauss(r) * (0.55 + 0.25 * rad);
    const y = gauss(r) * 0.035 * (0.6 + rad * 0.5);
    const anel = Math.abs(Math.sin(rad * 4.2)) ** 3; // falhas concêntricas, onde os planetas varrem a poeira
    out.set([Math.cos(ang) * rad, y, Math.sin(ang) * rad, Math.min(1, 0.18 + 0.45 * anel + r() * 0.3)], i * 4);
  }
  return out;
}

/** Raio da Terra, em unidades de cena. */
export const EARTH_RADIUS = 0.9;

/** Terra: esfera; brilho > 0,5 = continente, ≤ 0,5 = oceano. */
export function terra(count: number, seed: number): Float32Array {
  const r = seeded(seed);
  const out = new Float32Array(count * 4);
  const relevo = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [dx, dy, dz] = direction(r);
    const rad = EARTH_RADIUS * (r() < 0.86 ? 1 : 0.985 + r() * 0.05); // superfície + uma atmosfera fina
    out.set([dx * rad, dy * rad, dz * rad, 0], i * 4);
    // relevo de baixa frequência: soma de ondas na direção
    relevo[i] =
      Math.sin(dx * 3.1 + 1.3) * Math.cos(dy * 2.3 - 0.7) +
      0.8 * Math.sin(dz * 2.1 + dx * 1.7 + 2.0) +
      0.5 * Math.cos(dy * 4.1 + dz * 2.3) +
      0.3 * Math.sin(dx * 6.3 - dz * 5.1 + dy * 3.7);
  }
  // cerca de 32% da superfície é continente: o corte é o percentil 68 do relevo
  const ordenado = Float32Array.from(relevo).sort();
  const corte = ordenado[Math.min(count - 1, Math.floor(count * 0.68))]!;
  for (let i = 0; i < count; i++) out[i * 4 + 3] = relevo[i]! > corte ? 0.55 + r() * 0.45 : 0.1 + r() * 0.4;
  return out;
}

/** Poeira em redemoinho em volta de um centro (ponto de partida da versão curta). */
export function poeira(cx: number, cy: number, raio: number, altura: number, count: number, seed: number): Float32Array {
  const r = seeded(seed);
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const ang = r() * Math.PI * 2;
    const rad = raio * (0.35 + Math.pow(r(), 0.6) * 0.9) + gauss(r) * 0.15;
    out.set([cx + Math.cos(ang) * rad, cy + gauss(r) * altura, Math.sin(ang) * rad * 0.8, 0.1 + r() * 0.5], i * 4);
  }
  return out;
}
