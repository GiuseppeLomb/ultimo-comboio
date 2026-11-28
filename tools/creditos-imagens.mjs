// Gera assets/imagens/CREDITOS_IMAGENS.md a partir de usadas.json (escrito por tools/montagens.mjs) e das buscas guardadas.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('../assets/imagens/', import.meta.url));
const usadas = JSON.parse(readFileSync(D + 'usadas.json', 'utf8'));
const linhas = [];
for (const id of Object.keys(usadas).sort()) {
  for (const t of usadas[id]) {
    const m = t.match(/^(.*)_(\d+)$/);
    const j = JSON.parse(readFileSync(`${D}_fontes/busca/${m[1]}.json`, 'utf8'));
    const x = j.resultados[+m[2]];
    const esc = (s) => String(s || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
    linhas.push(`| ${id} | ${esc(x.titulo)} | ${esc(x.autor)} | ${x.pagina} | ${x.licenca} |`);
  }
}
const md = `# Créditos das imagens

## Fotografias (CC0 ou domínio público, via Openverse)
Todas as fotografias abaixo são CC0 ou marcadas como domínio público (PDM). Foram recortadas, combinadas com texto e desenho
feitos por script (\`tools/montagens.mjs\`) e passadas pelo filtro do jogo (\`tools/filtro_imagens.mjs\`).

| Imagem do jogo | Título original | Autor | Página | Licença |
|---|---|---|---|---|
${linhas.join('\n')}

## Imagens geradas para o jogo
- \`ret_abilio_jornais\`, \`img_cabine_vazia\`, \`ret_alma_maria\`: referências de estilo aprovadas, geradas com Higgsfield (ver \`referencias.json\`).
- As restantes 12 (retratos, Inês, finais Troca e Alvorada 1) virão do Higgsfield; até lá o jogo mostra um placeholder.

## Fontes usadas no texto das imagens
- Special Elite (Astigmatic) — Apache 2.0 — \`fonts/SpecialElite-Regular.ttf\` (máquina de escrever, documentos).
- Permanent Marker (Font Diner) — Apache 2.0 — \`fonts/PermanentMarker-Regular.ttf\` (grafitos, riscos).
- Nothing You Could Do (Kimberly Geswein) — SIL OFL 1.1 — \`fonts/NothingYouCouldDo.ttf\` (letra manual).
- VT323 (Peter Hull) — SIL OFL 1.1 — \`fonts/VT323-Regular.ttf\` (rótulos de TV).
`;
writeFileSync(D + 'CREDITOS_IMAGENS.md', md);
console.log(linhas.length, 'linhas de créditos');
