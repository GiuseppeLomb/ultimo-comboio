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

Alterações (`tools/pipeline/modelos.json`): pesos do braço reparados e pontes mão–anca/pernas cortadas no Blender
(o rig gerado deixava vértices longe do braço com pesos da mão), animações da Universal Animation Library (CC0)
no lugar das do rigging, de frente para +Z,
altura real (Nuno 1,78 m, Custódio 1,74 m; banco com 1,9 m de comprimento), origem nos pés, ~8 000 triângulos por
personagem e 2 000 no banco, só a textura de cor a 1024 px em KTX2, geometria meshopt.

## Poly Haven (CC0)

Modelos de https://polyhaven.com, licença **CC0 1.0 (domínio público)**, descarregados por `tools/pipeline/polyhaven.mjs`
(glTF a 1K) e reduzidos por `tools/pipeline/modelos.mjs`:

- metal_trash_can.glb — "Metal Trash Can": https://polyhaven.com/a/metal_trash_can (2 500 triângulos; na cena só o ferrugento)
- weed_plant_02.glb — "Weed Plant 02": https://polyhaven.com/a/weed_plant_02 (1 500)
- nettle_plant.glb — "Nettle Plant": https://polyhaven.com/a/nettle_plant (1 800)
- fern_02.glb — "Fern 02": https://polyhaven.com/a/fern_02 (1 200)

## Gerados

- jornais_custodio.glb — jornais em tecido sobre o Custódio deitado: simulação de tecido do Blender
  (`tools/pipeline/blender_jornais.py`), cozida numa malha.
