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

- nuno_rig.glb (Nuno) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_153420_96cecf9a-551c-45ad-b323-28eef1ffb370.glb (imagem de origem: nuno_corpo.png) Correções no Blender (P6): malha rodada −90° para o esqueleto, ossos e pesos dos braços e das pernas refeitos pela malha, sapatos no pé.
- custodio_rig.glb (Custódio) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261129_153421_ffe36d9d-52ea-471d-a3a7-4f3ce7730119.glb (imagem de origem: custodio_corpo.png)
- comboio/ines_rig.glb (Inês) — gerado no Higgsfield: https://d8j0ntlcm91z4.cloudfront.net/user_3FepwBz9rNTYb5pSxSUT3pLdzGc/hf_20261130_090020_0004bc8d-9f36-4001-b4a6-ca58ec2aef80.glb (imagem de origem: ines_corpo.png). Carrega depois do título (só entra na V3). Correções no Blender: malha rodada −90° para o esqueleto, ossos dos braços e das pernas postos dentro da malha, pesos dos braços refeitos, cada perna só com os ossos do seu lado, bainhas na canela, mochila presa ao tronco.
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

## P3: almas e isqueiro (a Inês provisória foi trocada pelo modelo dela, acima)

- alma_h.glb, alma_v.glb, alma_m.glb: as personagens CC0 da Quaternius acima (business, adventurer, woman), com os ossos renomeados, os pés presos às pernas e as animações da Universal Animation Library 1 e 2 (Quaternius, CC0) convertidas para o esqueleto delas (`tools/pipeline/blender_limpar.py --quaternius`, `blender_animar.py`).
- isqueiro.glb — "Vintage Lighter": https://polyhaven.com/a/vintage_lighter (Poly Haven, CC0), 600 triângulos.
- Modelos do Sketchfab (CC-BY e CC0), descarregados pela API: autores e links em `fontes/sketchfab/creditos.json`; entram nos Créditos do jogo quando são usados.

## P4: comboio (`comboio/`)

Do Sketchfab, descarregados pela API depois de confirmar a licença (autor e link também em `fontes/sketchfab/creditos.json`); alterados: reduzidos, recortados, à escala do comboio, comprimidos (KTX2, meshopt), cor e materiais do jogo.
- bancos_napa.glb — "Old Train Seats", octane2, CC BY 4.0: https://sketchfab.com/3d-models/5c06813c8bdc40bb8e4f257ed92ad6fa
- sanita.glb — "Filthy Prison Toilet", Mark Peters, CC BY 4.0: https://sketchfab.com/3d-models/b8bdb85f59a44a8ea4b0783c8d22f373
- lavatorio.glb — "Old Dirty Pedestal Sink", Renend Studio, CC BY 4.0: https://sketchfab.com/3d-models/4a9095d3540144c7bd8bcefe0de2a227
- espelho.glb — "Mirror", Difficult, CC BY 4.0: https://sketchfab.com/3d-models/237787f29d904c0fb685d76c928c612a
- porta_rolos.glb — "Toilet Paper Holder", Mehdi Shahsavan, CC BY 4.0: https://sketchfab.com/3d-models/a725f835410b418ab6be823f29caf2a6
- alavanca.glb — "CC0 - Lever", plaggy (a licença registada no Sketchfab é CC BY 4.0): https://sketchfab.com/3d-models/1d4a93a0427a43ffabb5cc47c8a819be
- intercomunicador.glb — "Loudspeaker", HippoStance, CC BY 4.0: https://sketchfab.com/3d-models/c68ab3d0b1eb46c7973ab1b64f4f904a
- farol_locomotiva.glb — "Locomotive Headlamp", Scottish Maritime Museum, CC0: https://sketchfab.com/3d-models/f4f2e2d5cbda44ae8f059a267b459269

Da Poly Haven (CC0): radio.glb — "Vintage Radio Transceiver" (https://polyhaven.com/a/vintage_radio_transceiver); mala.glb — "Vintage Suitcase" (https://polyhaven.com/a/vintage_suitcase).

Feitos no Blender para este jogo (`tools/pipeline/kit.mjs`, `blender_kit.py`), com texturas da ambientCG (CC0): bagageiro, rolo_destino, apito, gancho, suporte_lanterna; e, para a estação, mao_francesa e marco_km.

## P5: estação (`estacao/`)

Do Sketchfab, descarregados pela API depois de confirmar a licença (também em `fontes/sketchfab/creditos.json`); alterados: reduzidos, à escala, comprimidos (KTX2, meshopt), cor e materiais do jogo.
- Antique Iron Safe — pixelgrapher, CC BY 4.0: https://sketchfab.com/3d-models/196cf0d3d5094b50874dbf51064a7d3e
- Phone VEF TA 68 — strnroman, CC BY 4.0: https://sketchfab.com/3d-models/c848036e1d5f455797476659dfd12b06
- Rusty Filing Cabinet — Amiel Goco, CC BY 4.0: https://sketchfab.com/3d-models/619484b78fbe449ea5c0cdb68e8f2bd6
- Rusty Electric Box — randombug, CC BY 4.0: https://sketchfab.com/3d-models/2d7b31aeab5f4b90991e137dd3786fad
- Railway Light Signals — Voynaroveech, CC BY 4.0: https://sketchfab.com/3d-models/19ec11684eae47eb96474634750b4398
- Dead Tree — MaX3Dd, CC BY 4.0: https://sketchfab.com/3d-models/33ccce6111604656a4b5709483670ec3
- Old tree — evolveduk, CC BY 4.0: https://sketchfab.com/3d-models/3cb4d59eb4844dc4802480e9ee53785e
- Wire Fence — Pixel-bit, CC BY 4.0: https://sketchfab.com/3d-models/a9fd3ae41f744b9bb8becb64180a1231
- Ashtray (used) — Glowbox 3D, CC BY 4.0: https://sketchfab.com/3d-models/e15c6a08493a495f99970bc2e951083a
- Bulkhead Lamp (Game Ready) — andersonmat, CC BY 4.0: https://sketchfab.com/3d-models/c7ecba33758a46c78537c1c9e6161aeb

Da Poly Haven (CC0): tv.glb — "Television 02" (https://polyhaven.com/a/television_02); secretaria.glb — "Metal Office Desk" (https://polyhaven.com/a/metal_office_desk); cadeira.glb — "Painted Wooden Chair 01" (https://polyhaven.com/a/painted_wooden_chair_01).

Feitos no Blender para este jogo: mao_francesa.glb e marco_km.glb (kit, `tools/pipeline/kit.mjs`).

## Gerados

- jornais_custodio.glb — jornais em tecido sobre o Custódio deitado: simulação de tecido do Blender
  (`tools/pipeline/blender_jornais.py`), cozida numa malha.
