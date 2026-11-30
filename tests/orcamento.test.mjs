// P1 (PLANO_PRODUTO.md): orçamentos de download e assets comprimidos e em dia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildManifest, ORCAMENTO, R } from '../tools/pipeline/manifesto.mjs';
import { FONTES, sha1 } from '../tools/pipeline/imagens.mjs';

// largura e altura de um WebP (VP8, VP8L ou VP8X)
function webpSize(b) {
  const tag = b.toString('ascii', 12, 16);
  if (tag === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (tag === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (tag === 'VP8L') { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
  return [0, 0];
}
// JSON de um .glb
function glbJson(b) { return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); }

test('orçamentos: arranque ≤ 15 MB e total ≤ 60 MB (o que o jogador descarrega)', () => {
  const m = buildManifest();
  assert.ok(m.resumo.arranque <= ORCAMENTO.arranque, `arranque ${(m.resumo.arranque / 1e6).toFixed(1)} MB`);
  assert.ok(m.resumo.total <= ORCAMENTO.total, `total ${(m.resumo.total / 1e6).toFixed(1)} MB`);
});

test('imagens: cada imagem existente tem WebP no tamanho do ecrã, feito a partir do PNG atual', () => {
  const ids = JSON.parse(readFileSync(join(R, 'assets/imagens/existentes.json'), 'utf8'));
  const fontes = JSON.parse(readFileSync(FONTES, 'utf8'));
  const falta = [], velho = [], medida = [];
  for (const id of ids) {
    const f = join(R, 'assets/imagens/web', id + '.webp');
    if (!existsSync(f)) { falta.push(id); continue; }
    if (fontes[id] !== sha1(join(R, 'assets/imagens', id + '.png'))) velho.push(id);
    const [w, h] = webpSize(readFileSync(f));
    if (!((w === 960 && h === 540) || (w === 640 && h === 800))) medida.push(`${id} ${w}x${h}`);
  }
  assert.deepEqual(falta, [], 'sem WebP (correr node tools/pipeline/imagens.mjs)');
  assert.deepEqual(velho, [], 'PNG mudou depois do WebP (correr node tools/pipeline/imagens.mjs <id>)');
  assert.deepEqual(medida, [], 'tamanho errado');
});

test('modelos: todos comprimidos com meshopt e com a fonte guardada', () => {
  const dir = join(R, 'assets/modelos');
  // os do Sketchfab não ficam no git: a fonte conta se estiver registada (autor, link, licença) em creditos.json
  const cf = join(dir, 'fontes', 'sketchfab', 'creditos.json');
  const cred = existsSync(cf) ? JSON.parse(readFileSync(cf, 'utf8')) : {};
  const glbs = [...readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => ['', f]),
    ...['comboio', 'estacao'].flatMap((sub) => (existsSync(join(dir, sub)) ? readdirSync(join(dir, sub)).filter((f) => f.endsWith('.glb')).map((f) => [sub, f]) : []))];
  assert.ok(glbs.length >= 4);
  for (const [sub, f] of glbs) {
    const j = glbJson(readFileSync(join(dir, sub, f)));
    assert.ok((j.extensionsRequired || []).includes('EXT_meshopt_compression'), f + ' sem meshopt');
    const nome = f.replace(/\.glb$/, '');
    assert.ok(existsSync(join(dir, 'fontes', f)) || cred[nome], f + ' sem fonte em assets/modelos/fontes/ nem em creditos.json');
  }
});
