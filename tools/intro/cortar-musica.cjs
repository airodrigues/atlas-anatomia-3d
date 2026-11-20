// Recorta um trecho de um MP3 sem recodificar (copia os quadros inteiros), para virar a trilha da abertura.
// Uso: node tools/intro/cortar-musica.cjs <entrada.mp3> <saida.mp3> <inicio em s> <duração em s>
// A precisão é de um quadro (26 ms). O começo e o fim do trecho recebem o esmaecer de volume no próprio código da abertura.
const fs = require('fs');
const [entrada, saida, iniArg, durArg] = process.argv.slice(2);
const buf = fs.readFileSync(entrada);
const inicio = Number(iniArg), duracao = Number(durArg);

const TAXAS = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }; // por versão MPEG (3 = 1, 2 = 2, 0 = 2.5)
const BITS_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITS_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

/** Lê o cabeçalho de um quadro MPEG camada 3 na posição p; null se não for um. */
function quadro(p) {
  if (p + 4 > buf.length || buf[p] !== 0xff || (buf[p + 1] & 0xe0) !== 0xe0) return null;
  const versao = (buf[p + 1] >> 3) & 3, camada = (buf[p + 1] >> 1) & 3;
  const iBits = buf[p + 2] >> 4, iTaxa = (buf[p + 2] >> 2) & 3, enchimento = (buf[p + 2] >> 1) & 1;
  if (versao === 1 || camada !== 1 || iBits === 0 || iBits === 15 || iTaxa === 3) return null;
  const taxa = TAXAS[versao][iTaxa];
  const kbps = (versao === 3 ? BITS_V1 : BITS_V2)[iBits];
  const amostras = versao === 3 ? 1152 : 576;
  return { tamanho: Math.floor(((amostras / 8) * kbps * 1000) / taxa) + enchimento, segundos: amostras / taxa };
}

// pula a etiqueta ID3v2, se houver
let p = 0;
if (buf.toString('latin1', 0, 3) === 'ID3') p = 10 + ((buf[6] & 0x7f) << 21) + ((buf[7] & 0x7f) << 14) + ((buf[8] & 0x7f) << 7) + (buf[9] & 0x7f);
while (p < buf.length && !quadro(p)) p++;

const partes = [];
let t = 0, primeiro = true, tIni = -1, tFim = 0;
while (p < buf.length) {
  const q = quadro(p);
  if (!q) {
    p++;
    continue;
  }
  const dados = buf.subarray(p, p + q.tamanho);
  // o primeiro quadro pode ser só um índice (Xing/Info), sem som: ele descreveria a faixa inteira, então fica de fora
  const indice = primeiro && (dados.includes('Xing') || dados.includes('Info'));
  primeiro = false;
  if (!indice) {
    if (t >= inicio && t < inicio + duracao) {
      if (tIni < 0) tIni = t;
      partes.push(dados);
      tFim = t + q.segundos;
    }
    t += q.segundos;
  }
  p += q.tamanho;
}
fs.mkdirSync(require('path').dirname(saida), { recursive: true });
fs.writeFileSync(saida, Buffer.concat(partes));
console.log(`faixa: ${t.toFixed(2)} s · trecho gravado: ${tIni.toFixed(3)} → ${tFim.toFixed(3)} s · ${partes.length} quadros · ${(fs.statSync(saida).size / 1e6).toFixed(2)} MB → ${saida}`);
