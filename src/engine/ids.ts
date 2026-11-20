/** Id global numérico (gid) de uma estrutura: 1..MAX_GID. 0 = nada. Vai em 2 canais de 8 bits do alvo `id`. */
export const MAX_GID = 65535;

export function encodeGid(gid: number): [r: number, g: number] {
  return [gid & 255, (gid >> 8) & 255];
}

export function decodeGid(r: number, g: number): number {
  return (Math.round(r) & 255) | ((Math.round(g) & 255) << 8);
}
