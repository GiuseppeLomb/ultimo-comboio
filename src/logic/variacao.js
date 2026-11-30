// Regras de variação (PLANO_PRODUTO.md, b): a variante de cada peça escolhe-se pelo hash da posição e, se for igual a
// um vizinho já escolhido, passa à seguinte. Assim nenhum vizinho fica igual (teste em tests/variacao.test.mjs).

// hash inteiro de (i, j, semente) → [0, 1)
function h(i, j, s) {
  let x = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1103515245);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

// variante de 0 a n−1 para a posição (i, j), diferente de todas as dos vizinhos dados
export function variante(i, j, n, semente, vizinhos = []) {
  let v = Math.floor(h(i, j, semente) * n);
  for (let k = 0; k < n && vizinhos.includes(v); k++) v = (v + 1) % n;
  return v;
}

// fila (árvores, ervas, cartazes): cada uma diferente da anterior (n ≥ 2)
export function sequencia(len, n, semente) {
  const r = [];
  for (let i = 0; i < len; i++) r.push(variante(i, 0, n, semente, i ? [r[i - 1]] : []));
  return r;
}

// grelha (lajes da plataforma): diferente da da esquerda e da de baixo; com n ≥ 3 há sempre uma livre
export function grelha(nx, nz, n, semente) {
  const g = [];
  for (let j = 0; j < nz; j++) {
    g.push([]);
    for (let i = 0; i < nx; i++) {
      const viz = [];
      if (i) viz.push(g[j][i - 1]);
      if (j) viz.push(g[j - 1][i]);
      g[j].push(variante(i, j, n, semente, viz));
    }
  }
  return g;
}

// número pseudo-aleatório estável por posição (rotação, escala), em [0, 1)
export const ruido = (i, j, semente) => h(i, j, semente + 7919);
