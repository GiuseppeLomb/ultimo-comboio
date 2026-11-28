// Depois de pôr PNG em assets/imagens/, correr:  node tools/listar-imagens.mjs
// Atualiza assets/imagens/existentes.json (o jogo só pede as imagens que estão na lista; as outras dão placeholder).
import { readdirSync, writeFileSync } from 'node:fs';
const dir = new URL('../assets/imagens/', import.meta.url);
const ids = readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort();
writeFileSync(new URL('existentes.json', dir), JSON.stringify(ids, null, 1) + '\n');
console.log(`${ids.length} imagens:`, ids.join(', ') || '(nenhuma)');
