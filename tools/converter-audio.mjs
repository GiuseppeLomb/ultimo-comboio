// Gera cópias .m4a (AAC) de todos os .ogg em assets/audio, para o Safari/iOS (que não descodifica Ogg Vorbis).
// Os .ogg ficam; o jogo escolhe o formato com canPlayType. Uso:
//   node tools/converter-audio.mjs <caminho do ffmpeg>     (ou variável FFMPEG)
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ffmpeg = process.argv[2] || process.env.FFMPEG || 'ffmpeg';
const root = fileURLToPath(new URL('../assets/audio/', import.meta.url));
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.ogg')) files.push(p);
  }
})(root);
let n = 0;
for (const src of files) {
  const out = src.replace(/\.ogg$/, '.m4a');
  if (existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs) continue;
  const music = src.includes('musica');
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', src, '-c:a', 'aac', '-b:a', music ? '128k' : '96k', '-movflags', '+faststart', out]);
  n++;
}
console.log(`${files.length} ficheiros .ogg, ${n} convertidos para .m4a`);
