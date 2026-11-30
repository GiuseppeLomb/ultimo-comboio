// Regras de variação da P5: nenhum vizinho igual (lajes, árvores, ervas, cartazes) e escolha estável.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grelha, sequencia, variante } from '../src/logic/variacao.js';

test('variação: na grelha nenhuma peça é igual à da esquerda, direita, cima ou baixo', () => {
  for (const [nx, nz, n, s] of [[16, 3, 5, 47], [40, 12, 3, 7], [25, 25, 4, 1983]]) {
    const g = grelha(nx, nz, n, s);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (i + 1 < nx) assert.notEqual(g[j][i], g[j][i + 1], `(${i},${j}) igual à da direita`);
      if (j + 1 < nz) assert.notEqual(g[j][i], g[j + 1][i], `(${i},${j}) igual à de cima`);
    }
    const usadas = new Set(g.flat());
    assert.equal(usadas.size, n, 'usa todas as variantes');
  }
});

test('variação: nas filas (árvores, ervas, cartazes) nenhuma é igual à anterior', () => {
  for (const [len, n, s] of [[21, 2, 5], [200, 4, 11], [8, 8, 3]]) {
    const q = sequencia(len, n, s);
    for (let i = 1; i < len; i++) assert.notEqual(q[i], q[i - 1], `posição ${i}`);
  }
});

test('variação: a escolha é sempre a mesma para a mesma posição', () => {
  assert.deepEqual(grelha(10, 4, 3, 9), grelha(10, 4, 3, 9));
  assert.equal(variante(3, 4, 6, 2, []), variante(3, 4, 6, 2, []));
});
