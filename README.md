# Último Comboio

Terror sobrenatural em loop, vista de cima, estilo PlayStation 1. Jogo de browser curto (20–40 min), em português de Portugal. Versão 1.0.

**Jogar:** https://giuseppelomb.github.io/ultimo-comboio/ (sem conta nem instalação; computador ou telemóvel)

Novembro de 1998, quase meia-noite. Perdeste o último autocarro. O último comboio sai do Apeadeiro de Santa Luzia às 23:59. Seis voltas, quatro finais.

## Controlo
- **Andar:** clicar no chão, WASD ou setas (Shift corre). No telemóvel: tocar no chão ou arrastar no lado esquerdo.
- **Examinar:** clicar no que brilha, ou **E** perto. Ações fortes gastam fósforos (4 por volta).
- **Isqueiro:** F ou o botão da chama (o gás não dura).
- **Inventário:** I; **Caderno:** C; **Pausa:** Esc; **Comandos:** H ou ?.
- **Usar um item:** Usar no inventário e clicar/tocar no objeto, ou arrastar o aviso "Usar: …" até ao objeto.
- Definições: volume, sem som, gore reduzido, tamanho do texto, reduzir movimento.

## Técnica
Sem passo de build: `index.html` + ES modules + importmap. Three.js com shader próprio (salto de vértices, texturas afins, luz Gouraud, cor de 15 bits com dithering, corte por planos). Texturas geradas por código; personagens CC0 em `assets/modelos`, som e música em `assets/audio` (OGG e cópias .m4a para o Safari), imagens em `assets/imagens`. Lógica em `src/logic/` (JS puro, testada), dados em `src/data/`, desenho em `src/render/`, interface em `src/ui/`, história ligada em `src/game/story.js`.

- Correr localmente: qualquer servidor estático na raiz (ex.: `python -m http.server`).
- Testes: `npm test` — sintaxe e imports de `src/`, lógica, contraste do texto (WCAG AA), os 4 finais pelo caminho do GUIÃO e os orçamentos de download (arranque ≤ 15 MB, total ≤ 60 MB).
- Pipeline de assets (`tools/pipeline/`, precisa de `npm install`):
  - modelos: `blender -b -P tools/pipeline/blender_limpar.py -- entrada.glb assets/modelos/fontes/nome.glb --altura 1.75` (escala, origem nos pés, redução, materiais), depois `node tools/pipeline/modelos.mjs` (glTF-Transform e meshopt; KTX2 quando o KTX-Software estiver instalado);
  - imagens: depois de mudar um PNG em `assets/imagens/`, `node tools/pipeline/imagens.mjs <id>` (WebP no tamanho do ecrã, que é o que o jogo descarrega);
  - `node tools/pipeline/manifesto.mjs` escreve `assets/manifesto.json` (o que o jogador descarrega, por grupo).
- Look: o produto usa o L3 "Pintura fotográfica" (PLANO_PRODUTO.md); `?look=L1` mostra o look do protótipo.
- Ferramentas de teste: `?debug=1` (escolher volta, saltar tempo, dar itens, forçar finais, ver colisões, desligar almas).
- Capturas a 390, 768 e 1440 px e sessões completas em Edge e WebKit: [`docs/capturas/`](docs/capturas/).
- Estado, decisões e a solução dos 4 finais: [PROGRESSO.md](PROGRESSO.md).

## Créditos
Último Comboio — um jogo de Giuseppe Teles Lombardo.

- [three.js](https://threejs.org) 0.187 — licença MIT (`vendor/three/LICENSE`).
- Fonte [VT323](https://fonts.google.com/specimen/VT323) de Peter Hull — SIL Open Font License 1.1 (`fonts/OFL.txt`).
- Personagens 3D de [Quaternius](https://quaternius.com) — CC0 (`assets/modelos/LICENCA.md`).
- Nuno, Custódio, Inês, o banco do Custódio, o candeeiro, o caixote, a placa do apeadeiro, a porta e a janela: gerados no Higgsfield (Tripo H3.1 + rigging) — `assets/modelos/LICENCA.md`.
- Imagens: ver [`assets/imagens/CREDITOS_IMAGENS.md`](assets/imagens/CREDITOS_IMAGENS.md).
- Som e música: ver [`assets/CREDITOS_AUDIO.md`](assets/CREDITOS_AUDIO.md) (o apito do comboio é CC BY 3.0, com atribuição).
- Redução dos modelos com glTF-Transform e meshoptimizer (MIT).
