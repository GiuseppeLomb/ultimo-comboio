// Procura fotografias CC0 / domínio público no Openverse (sem chave) e descarrega candidatas.
//   node tools/openverse.mjs procurar "<termos>" <etiqueta>   → assets/imagens/_fontes/busca/<etiqueta>.json (+ miniaturas)
//   node tools/openverse.mjs obter <etiqueta> <n>             → descarrega o original n para _fontes/<etiqueta>_<n>.<ext>
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../assets/imagens/_fontes/', import.meta.url));
const BUSCA = ROOT + 'busca/';
mkdirSync(BUSCA, { recursive: true });
const UA = { 'User-Agent': 'ultimo-comboio-tools/1.0 (jogo independente; uso de imagens CC0)' };

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: UA, redirect: 'follow' });
    if (r.ok) return r;
    if (r.status === 429) { await new Promise((s) => setTimeout(s, 4000 * (i + 1))); continue; }
    throw new Error(r.status + ' ' + url);
  }
  throw new Error('demasiados pedidos: ' + url);
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'procurar') {
  const q = encodeURIComponent(a);
  const r = await get(`https://api.openverse.org/v1/images/?q=${q}&license=cc0,pdm&page_size=20&mature=false`);
  const j = await r.json();
  const res = j.results
    .filter((x) => ['cc0', 'pdm'].includes(x.license))
    .map((x) => ({ titulo: x.title, autor: x.creator || 'desconhecido', licenca: x.license === 'cc0' ? 'CC0 1.0' : 'Domínio público (PDM)', pagina: x.foreign_landing_url, url: x.url, miniatura: x.thumbnail, w: x.width || 0, h: x.height || 0, fonte: x.source }))
    .sort((p, q2) => (q2.w || 0) - (p.w || 0));
  writeFileSync(BUSCA + b + '.json', JSON.stringify({ termos: a, resultados: res }, null, 1));
  let k = 0;
  for (const [i, x] of res.slice(0, 8).entries()) {
    try {
      const t = await get(x.miniatura || x.url);
      writeFileSync(`${BUSCA}${b}_${i}.jpg`, Buffer.from(await t.arrayBuffer()));
      k++;
    } catch (e) { /* miniatura indisponível */ }
  }
  console.log(`${b}: ${res.length} resultados CC0/PDM, ${k} miniaturas`);
} else if (cmd === 'obter') {
  const j = JSON.parse(readFileSync(BUSCA + a + '.json', 'utf8'));
  const x = j.resultados[+b];
  const ext = (x.url.match(/\.(jpe?g|png|webp|tiff?)(\?|$)/i) || [, 'jpg'])[1].toLowerCase();
  const out = `${ROOT}${a}_${b}.${ext}`;
  if (!existsSync(out)) {
    const r = await get(x.url);
    writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  }
  console.log(out);
} else {
  console.log('uso: procurar "<termos>" <etiqueta> | obter <etiqueta> <n>');
}
