// Manifesto dos ficheiros que o jogador descarrega, por grupo, com o tamanho de cada um:
//   node tools/pipeline/manifesto.mjs      → escreve assets/manifesto.json
// Grupos: "arranque" (tudo o que o título precisa), "imagens" (WebP, por volta, em segundo plano),
// "som" (só o formato .ogg; o .m4a é a alternativa do Safari e tem tamanho parecido), "modelos" (pedidos antes do
// título) e "comboio" (modelos e texturas do comboio em assets/modelos/comboio e assets/texturas/comboio: carregam
// depois do título, durante a abertura, porque o comboio só chega a meio da primeira volta).
// O teste tests/orcamento.test.mjs reconstrói isto e confere os orçamentos do PLANO_PRODUTO.md (P1).
import { readdirSync, statSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ORCAMENTO = { arranque: 15e6, total: 60e6 };

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    const f = join(dir, n);
    if (statSync(f).isDirectory()) walk(f, out); else out.push(f);
  }
  return out;
}
const rel = (f) => relative(R, f).split('\\').join('/');

export function buildManifest() {
  const files = [];
  const add = (grupo, f) => files.push({ f: rel(f), grupo, bytes: statSync(f).size });
  // arranque: página, estilos, código, bibliotecas, letra, modelos, listas e a imagem do título
  for (const f of ['index.html', 'style.css', 'assets/imagens/existentes.json', 'assets/audio/sfx/sfx.json', 'assets/imagens/web/img_titulo.webp']) if (existsSync(join(R, f))) add('arranque', join(R, f));
  for (const f of walk(join(R, 'src'))) if (/\.(js|json)$/.test(f)) add('arranque', f);
  for (const f of walk(join(R, 'vendor'))) if (/\.(js|wasm)$/.test(f)) add('arranque', f);
  // letras: só as que o style.css pede (as outras de fonts/ servem às ferramentas das montagens)
  for (const m of readFileSync(join(R, 'style.css'), 'utf8').matchAll(/url\('(fonts\/[^']+)'\)/g)) add('arranque', join(R, m[1]));
  for (const f of readdirSync(join(R, 'assets', 'modelos'))) if (f.endsWith('.glb')) add('modelos', join(R, 'assets', 'modelos', f));
  for (const f of walk(join(R, 'assets', 'modelos', 'comboio'))) if (f.endsWith('.glb')) add('comboio', f);
  for (const f of walk(join(R, 'assets', 'modelos', 'estacao'))) if (f.endsWith('.glb')) add('comboio', f); // adereços da estação (P5): também depois do título
  for (const f of walk(join(R, 'assets', 'texturas'))) if (f.endsWith('.webp')) add(/[\\/]comboio[\\/]/.test(f) ? 'comboio' : 'arranque', f); // L3: texturas fotográficas
  for (const f of walk(join(R, 'assets', 'imagens', 'web'))) if (f.endsWith('.webp') && !f.endsWith('img_titulo.webp')) add('imagens', f);
  for (const f of walk(join(R, 'assets', 'audio'))) if (f.endsWith('.ogg')) add('som', f);
  const soma = (g) => files.filter((x) => !g || x.grupo === g).reduce((s, x) => s + x.bytes, 0);
  // os modelos também são pedidos antes do título
  const resumo = { arranque: soma('arranque') + soma('modelos'), comboio: soma('comboio'), imagens: soma('imagens'), som: soma('som'), total: soma() };
  return { orcamento: ORCAMENTO, resumo, ficheiros: files.sort((a, b) => (a.grupo + a.f).localeCompare(b.grupo + b.f)) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const m = buildManifest();
  writeFileSync(join(R, 'assets', 'manifesto.json'), JSON.stringify(m, null, 1) + '\n');
  const mb = (b) => (b / 1e6).toFixed(1) + ' MB';
  console.log(`arranque ${mb(m.resumo.arranque)} (máx. ${mb(ORCAMENTO.arranque)}), comboio ${mb(m.resumo.comboio)}, imagens ${mb(m.resumo.imagens)}, som ${mb(m.resumo.som)}, total ${mb(m.resumo.total)} (máx. ${mb(ORCAMENTO.total)}); ${m.ficheiros.length} ficheiros`);
}
