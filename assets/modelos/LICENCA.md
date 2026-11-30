# Modelos 3D

Personagens de **Quaternius** (https://quaternius.com), licença **CC0 1.0 (domínio público)**.
Obtidos em Poly Pizza (página de cada modelo indica "Public Domain (CC0)"):

- base_anim.glb (esqueleto + animações) — "Hoodie Character": https://poly.pizza/m/gKLBoRsyKe
- business.glb — "Business Man": https://poly.pizza/m/JFrLIKqvCH
- woman.glb — "Animated Woman": https://poly.pizza/m/qJ2gsTUBHL
- adventurer.glb — "Adventurer": https://poly.pizza/m/5EGWBMpuXq

Alterações: reduzidos a ~1 000 vértices (meshoptimizer via glTF-Transform), sem normais/UV (recalculados no jogo),
animações reduzidas a Idle, Idle_Neutral, Walk, Run, HitRecieve, HitRecieve_2, Death e Interact. Texturas pintadas por código.

## Produto (gerados no Higgsfield)

Gerados por Giuseppe Teles Lombardo no **Higgsfield** (Tripo H3.1 + rigging), a partir das imagens de origem em
`docs/plano/fontes_3d/`. Originais em `assets/modelos/fontes/`; no jogo, a versão limpa por `tools/pipeline/`.

- nuno_rig.glb (Nuno) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_153420_96cecf9a-551c-45ad-b323-28eef1ffb370.glb (imagem de origem: nuno_corpo.png)
- custodio_rig.glb (Custódio) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_153421_ffe36d9d-52ea-471d-a3a7-4f3ce7730119.glb (imagem de origem: custodio_corpo.png)
- banco_custodio.glb (banco do Custódio) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_153232_f70cbef1-8a86-4422-ba5a-de10ead052c9.glb (imagem de origem: banco.png)
- candeeiro.glb (candeeiro de sódio) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_235609_bcbb4d12-6eae-4596-b652-3ac8e214e26e.glb (imagem de origem: candeeiro.png)
- caixote_rede.glb (caixote de rede ferrugento) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_235615_e2d48dda-a462-42f7-a570-3f1663c83407.glb (imagem de origem: caixote_rede.png)
- placa_apeadeiro.glb (placa do apeadeiro, painel em branco) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_235658_f0f20261-37a3-432e-9941-9c2bcb391b21.glb (imagem de origem: placa_apeadeiro.png)
- porta_dupla.glb (porta dupla de madeira) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_235836_a91c9a00-2984-42a5-9fc9-3cad3e3fab21.glb (imagem de origem: porta_dupla.png)
- janela.glb (janela de grades com telhadinho) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_235719_ae691466-9009-4871-becf-31313281d281.glb (imagem de origem: janela.png)

Alterações (`tools/pipeline/modelos.json`): pesos do braço reparados e pontes mão–anca/pernas cortadas no Blender
(o rig gerado deixava vértices longe do braço com pesos da mão), animações da Universal Animation Library (CC0)
no lugar das do rigging, de frente para +Z,
altura real (Nuno 1,78 m, Custódio 1,74 m; banco com 1,9 m de comprimento), origem nos pés, ~8 000 triângulos por
personagem e 2 000 no banco, só a textura de cor a 1024 px em KTX2, geometria meshopt. Objetos: altura ou largura
reais (candeeiro 3,8 m e 3 000 triângulos; caixote 0,75 m e 2 500; placa 1,9 m de largura e 2 000; porta 2,4 m e 2 000;
janela 1,55 m e 2 200), a maior medida horizontal em X, origem na base; o SANTA LUZIA da placa é um decalque do jogo.

## Poly Haven (CC0)

Modelos de https://polyhaven.com, licença **CC0 1.0 (domínio público)**, descarregados por `tools/pipeline/polyhaven.mjs`
(glTF a 1K) e reduzidos por `tools/pipeline/modelos.mjs`:

- metal_trash_can.glb — "Metal Trash Can": https://polyhaven.com/a/metal_trash_can (2 500 triângulos; já não está na cena: trocado pelo caixote_rede)
- weed_plant_02.glb — "Weed Plant 02": https://polyhaven.com/a/weed_plant_02 (1 500)
- nettle_plant.glb — "Nettle Plant": https://polyhaven.com/a/nettle_plant (1 800)
- fern_02.glb — "Fern 02": https://polyhaven.com/a/fern_02 (1 200)

## P3: almas, Inês provisória e isqueiro

- alma_h.glb, alma_v.glb, alma_m.glb: as personagens CC0 da Quaternius acima (business, adventurer, woman), com os ossos renomeados, os pés presos às pernas e as animações da Universal Animation Library 1 e 2 (Quaternius, CC0) convertidas para o esqueleto delas (`tools/pipeline/blender_limpar.py --quaternius`, `blender_animar.py`).
- isqueiro.glb — "Vintage Lighter": https://polyhaven.com/a/vintage_lighter (Poly Haven, CC0), 600 triângulos.
- Modelos do Sketchfab (CC-BY e CC0), descarregados pela API: autores e links em `fontes/sketchfab/creditos.json`; entram nos Créditos do jogo quando são usados.

## Gerados

- jornais_custodio.glb — jornais em tecido sobre o Custódio deitado: simulação de tecido do Blender
  (`tools/pipeline/blender_jornais.py`), cozida numa malha.
