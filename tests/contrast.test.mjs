// Contraste do texto (WCAG 2.1 AA: 4,5:1 para texto normal). Lê as cores do style.css.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('../style.css', import.meta.url)), 'utf8');
const varOf = (n) => (css.match(new RegExp('--' + n + ':\\s*(#[0-9a-fA-F]{6})')) || [])[1];
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('contraste AA nas cores de texto sobre os fundos do jogo', () => {
  const ink = varOf('ink'), dim = varOf('dim'), dimText = varOf('dim-text');
  assert.ok(ink && dim && dimText, 'variáveis de cor no :root');
  const pares = [
    ['texto principal', ink, '#000000'],
    ['texto principal nos painéis', ink, '#050605'],
    ['texto secundário (aviso, finais)', dimText, '#060807'],
    ['texto apagado (descrições, legendas)', dim, '#050605'],
    ['frase do caderno ainda sem sentido', (css.match(/\.nb-phrase p \{[^}]*color: (#[0-9a-fA-F]{6})/) || [])[1], '#050605'],
    ['final por encontrar', (css.match(/\.nb-end \{[^}]*color: (#[0-9a-fA-F]{6})/) || [])[1], '#050605'],
  ];
  const fracos = pares.filter(([, c, b]) => !c || ratio(c, b) < 4.5).map(([n, c, b]) => `${n}: ${c} sobre ${b} = ${c ? ratio(c, b).toFixed(2) : '?'}`);
  assert.deepEqual(fracos, []);
});
