// Folha de contacto das candidatas (para escolher a olho): node tools/folhas.mjs saida.jpg tag1 tag2 ...
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
const [out, ...tags] = process.argv.slice(2);
const B = 'assets/imagens/_fontes/busca/';
const CW = 220, CH = 150, N = 8;
const cv = createCanvas(CW * N, (CH + 16) * tags.length);
const g = cv.getContext('2d');
g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, cv.width, cv.height);
for (const [r, t] of tags.entries()) {
  const j = JSON.parse(readFileSync(B + t + '.json', 'utf8'));
  for (let i = 0; i < N; i++) {
    const f = `${B}${t}_${i}.jpg`;
    const x = i * CW, y = r * (CH + 16);
    if (existsSync(f)) {
      try {
        const im = await loadImage(f);
        const s = Math.min(CW / im.width, CH / im.height);
        g.drawImage(im, x + (CW - im.width * s) / 2, y, im.width * s, im.height * s);
      } catch (e) { /* miniatura inválida */ }
    }
    const x2 = j.resultados[i];
    g.fillStyle = '#ff0'; g.font = '12px sans-serif';
    if (x2) g.fillText(`${t}_${i} ${x2.w}x${x2.h}`, x + 3, y + CH + 12);
  }
}
writeFileSync(out, cv.toBuffer('image/jpeg', 78));
