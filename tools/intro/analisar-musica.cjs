// Mede o volume de uma música ao longo do tempo (uma linha por segundo), para escolher o trecho da abertura.
// Uso: node tools/intro/analisar-musica.cjs <arquivo.mp3> [de] [ate] [passo]   (em segundos; padrão: a faixa inteira, de 1 em 1 s)
const { chromium } = require('@playwright/test');
const fs = require('fs');
(async () => {
  const b64 = fs.readFileSync(process.argv[2]).toString('base64');
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage();
  const r = await page.evaluate(async ([dados, de, ate, passo]) => {
    const bin = Uint8Array.from(atob(dados), (c) => c.charCodeAt(0));
    const buf = await new OfflineAudioContext(2, 2, 44100).decodeAudioData(bin.buffer);
    const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a;
    const sr0 = buf.sampleRate, seg = [], sr = Math.round(sr0 * passo), ini = Math.round(de * sr0), lim = Math.min(a.length, Math.round(ate * sr0));
    for (let s = 0; ini + s * sr < lim; s++) {
      let e = 0, agudo = 0, pico = 0, ant = 0;
      const fim = Math.min(lim, ini + (s + 1) * sr);
      for (let i = ini + s * sr; i < fim; i++) {
        const v = (a[i] + b[i]) / 2;
        e += v * v;
        agudo += (v - ant) * (v - ant); // energia da diferença ≈ quanto de agudo há
        ant = v;
        if (Math.abs(v) > pico) pico = Math.abs(v);
      }
      const n = fim - (ini + s * sr);
      seg.push([Math.sqrt(e / n), Math.sqrt(agudo / n), pico]);
    }
    return { dur: buf.duration, sr: sr0, de, passo, canais: buf.numberOfChannels, seg };
  }, [b64, +(process.argv[3] ?? 0), +(process.argv[4] ?? 1e9), +(process.argv[5] ?? 1)]);
  await browser.close();
  console.log(`duração ${r.dur.toFixed(2)} s · ${r.sr} Hz · ${r.canais} canais`);
  const max = Math.max(...r.seg.map((x) => x[0]));
  r.seg.forEach(([rms, ag, pico], s) => console.log(`${(r.de + s * r.passo).toFixed(1).padStart(6)} s  ${'#'.repeat(Math.round((rms / max) * 50)).padEnd(50)} ${(20 * Math.log10(rms + 1e-9)).toFixed(1)} dB  brilho ${(ag / (rms + 1e-9)).toFixed(2)}  pico ${pico.toFixed(2)}`));
})().catch((e) => { console.error(e); process.exit(1); });
