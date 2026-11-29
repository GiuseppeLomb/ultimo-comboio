// Verificação de sintaxe de todo o código do jogo (os testes de lógica não importam o main.js nem a interface).
// 1) node --check em cada ficheiro de src/; 2) cada import relativo aponta para um ficheiro que existe,
// e cada nome importado é exportado por esse ficheiro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n.endsWith('.js')) files.push(p);
  }
})(SRC);

test('sintaxe: node --check em todos os ficheiros de src/', () => {
  assert.ok(files.length > 20);
  const bad = [];
  for (const f of files) {
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (r.status !== 0) bad.push(f.slice(ROOT.length + 1) + '\n' + (r.stderr || '').split('\n').slice(0, 5).join('\n'));
  }
  assert.deepEqual(bad, [], bad.join('\n\n'));
});

test('imports: cada import relativo existe e exporta os nomes pedidos', () => {
  const exportsOf = new Map();
  const getExports = (f) => {
    if (!exportsOf.has(f)) {
      const s = readFileSync(f, 'utf8');
      const names = new Set();
      for (const m of s.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
      for (const m of s.matchAll(/export\s*\{([^}]*)\}/g)) for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/).pop(); if (n) names.add(n); }
      exportsOf.set(f, names);
    }
    return exportsOf.get(f);
  };
  const bad = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/import\s*(?:\{([^}]*)\}\s*from\s*)?(?:[A-Za-z0-9_$*\s,]+from\s*)?['"](\.[^'"]+)['"]/g)) {
      const target = resolve(dirname(f), m[2]);
      if (!existsSync(target)) { bad.push(`${f.slice(ROOT.length + 1)}: não existe ${m[2]}`); continue; }
      if (m[1]) {
        const ex = getExports(target);
        for (const part of m[1].split(',')) {
          const n = part.trim().split(/\s+as\s+/)[0];
          if (n && !ex.has(n)) bad.push(`${f.slice(ROOT.length + 1)}: ${m[2]} não exporta ${n}`);
        }
      }
    }
  }
  assert.deepEqual(bad, [], bad.join('\n'));
});
