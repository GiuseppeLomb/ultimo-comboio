// Objetos do comboio (GUIÃO §7, 17–33). Coordenadas LOCAIS do comboio: x ao longo (0 = traseira da carruagem 3),
// z: −1,45 é a parede da plataforma, +1,45 a do lado da câmara. hit: [x, y, z, l, a, p]; stand: [x, z].
// seat: o objeto fica num banco (o main.js preenche hit/stand). loops: [primeira, última] volta em que existe.
// effect: o main.js trata (lanterna, apito, rolo...). Formato das ações igual ao de objects.js.
const NX = 61.4; // frente da cabine

export const TRAIN_OBJECTS = [
  {
    id: 'jornal_lista', img: 'img_jornal_lista', loops: [2, 6], seat: 17,
    text: 'Seis nomes. Seis lugares.', facts: ['lista_lugares'],
  },
  {
    id: 'lugar13', loops: [1, 2], seat: 13,
    text: 'Lugar 13. Alguém se sentou aqui e não se levantou.',
  },
  {
    id: 'janela', hit: [24.0, 1.55, -1.38, 1.3, 0.9, 0.12], stand: [24.0, -0.2],
    text: 'A mesma árvore. Outra vez a mesma árvore.',
  },
  {
    id: 'intercom', hit: [19.0, 2.3, -1.3, 0.35, 0.3, 0.25], stand: [19.4, -0.2],
    text: 'Um altifalante redondo. Só chia.',
    v: { 5: { text: "Uma voz sem respiração: 'Próxima paragem: Santa Luzia. Próxima paragem: Santa Luzia.'" }, 6: { text: "Uma voz sem respiração: 'Próxima paragem: tu.'" } },
  },
  {
    id: 'espelho', img: 'img_espelho_wc', hit: [34.2, 1.45, -1.3, 0.6, 0.7, 0.2], stand: [34.3, -0.55],
    text: "Atrás do espelho, uma página dobrada: 'Um maquinista sem rosto não sai da linha.' E o desenho de uma fotografia presa no suporte do horário da cabine.",
    frases: ['rosto'], facts: ['suporte_horario', 'pagina_espelho'],
    v: { 4: { text: "No espelho, escrito por dentro do vidro: 'Quem recusa perde o rosto.'", frases: ['rosto', 'recusa'],
      more: "Atrás do espelho, a página dobrada: 'Um maquinista sem rosto não sai da linha.' E o desenho de uma fotografia presa no suporte do horário da cabine." } },
  },
  {
    id: 'alavanca', hit: [27.21, 1.55, -1.33, 0.4, 0.5, 0.3], stand: [27.21, -0.3],
    text: 'Alavanca de emergência. Uma fechadura quadrada por baixo.',
  },
  {
    id: 'mala', img: 'img_mala', hit: [22.4, 2.36, -1.2, 0.85, 0.4, 0.5], stand: [22.4, -0.25],
    text: 'Uma mala esquecida no bagageiro. Ninguém a reclama.',
    actions: [{ id: 'abrir', label: 'Abrir a mala', cost: 1, matches: 2, once: true, sound: 'objetos/mala_abrir', done: 'Roupa dobrada, um terço e duas caixas de fósforos secos. Ficas com os fósforos.' }],
    after: [{ flags: ['acao_mala_abrir'], text: 'A mala aberta. Roupa dobrada e um terço.' }],
  },
  {
    id: 'mapa', img: 'img_mapa_linha', hit: [46.0, 1.45, -1.36, 1.9, 0.55, 0.15], stand: [46.0, -0.3],
    text: 'Santa Luzia — ▒▒▒▒▒▒▒▒ — Curva da Senhora — Vila Fria',
    after: [{ flags: ['mapa_decalque'], text: 'Santa Luzia — ALVORADA — Curva da Senhora — Vila Fria. O giz apanhou as letras raspadas.' }],
  },
  {
    id: 'porta_cabine', hit: [55.0, 1.1, 0, 0.35, 2.0, 0.95], stand: [54.35, 0],
    text: 'A porta da cabine. Uma fechadura triangular.',
    v: { 2: { img: 'img_cabine_vazia', text: 'Uma mão de sangue na porta. Pela janelinha: o lugar vazio. O manípulo mexe-se sozinho.', facts: ['cabine_vazia'] } },
    after: [{ flags: ['cabine_aberta'], text: 'A porta da cabine está aberta. Cheira a óleo e a frio.' }],
  },
  {
    id: 'cabine', img: 'img_cabine_vazia', hit: [NX - 1.6, 0.85, -0.55, 0.7, 1.1, 0.8], stand: [NX - 2.4, 0.3], needFlag: 'cabine_aberta',
    text: 'Ninguém conduz. O manípulo mexe-se sozinho.', facts: ['cabine_vazia'],
  },
  {
    id: 'lanterna', img: 'img_lanterna', loops: [2, 6], hit: [57.27, 1.55, -1.25, 0.45, 0.55, 0.45], stand: [57.3, -0.3], needFlag: 'cabine_aberta',
    text: 'A lanterna de serviço. Acesa. Não tem pilhas nem pavio.',
    actions: [
      { id: 'pegar', label: 'Pegar na lanterna', cost: 1, notFlag: ['lanterna_na_mao', 'lanterna_gancho', 'ines_lanterna'], effect: 'lanterna_pegar' },
      { id: 'pousar', label: 'Pousar no suporte', needFlag: 'lanterna_na_mao', effect: 'lanterna_pousar' },
    ],
    after: [
      { flags: ['lanterna_na_mao'], text: 'O suporte vazio. A luz está na tua mão.' },
      { flags: ['lanterna_gancho'], text: 'O suporte vazio. A lanterna está pendurada lá fora, à frente.' },
      { flags: ['ines_lanterna'], text: 'O suporte vazio. A luz está com a Inês.' },
    ],
  },
  {
    id: 'gancho', img: 'img_gancho_farol', hit: [NX + 0.05, 1.05, 0, 0.5, 0.6, 0.5], stand: [NX - 0.75, 0.1], needFlag: 'cabine_aberta',
    text: 'Um gancho. Para pendurar alguma coisa à frente.', facts: ['gancho'],
    actions: [{ id: 'pendurar', label: 'Pendurar a lanterna no gancho', cost: 1, notFlag: ['lanterna_gancho', 'ines_lanterna'], effect: 'lanterna_gancho' }],
    after: [{ flags: ['lanterna_gancho'], text: 'A lanterna está pendurada à frente. A luz vai à frente.' }],
  },
  {
    id: 'rolo', img: 'img_rolo_destino', hit: [NX - 0.05, 2.62, 0, 0.3, 0.45, 1.3], stand: [NX - 0.75, -0.2], needFlag: 'cabine_aberta',
    text: 'O rolo de destino. Oito casas em branco.',
    actions: [{ id: 'escrever', label: 'Escrever o destino', cost: 1, notFlag: 'rolo_alvorada', input: { letters: 8, answer: 'ALVORADA' }, flag: 'rolo_alvorada', sound: 'objetos/alavanca', done: 'As letras ficam. ALVORADA.', fail: 'As letras apagam-se sozinhas, uma a uma.' }],
    after: [{ flags: ['rolo_alvorada'], text: 'O rolo de destino diz ALVORADA.' }],
  },
  {
    id: 'apito', hit: [NX - 1.2, 2.4, 0, 0.25, 0.8, 0.25], stand: [NX - 1.9, 0.35], needFlag: 'cabine_aberta',
    text: 'O cordão do apito. Gasto onde as mãos o puxaram.',
    actions: [{ id: 'puxar', label: 'Puxar o apito três vezes', cost: 1, effect: 'apito' }],
  },
  {
    id: 'radio', hit: [NX - 0.5, 0.92, -1.16, 0.5, 0.3, 0.45], stand: [NX - 1.0, -0.4], needFlag: 'cabine_aberta',
    text: "Uma voz no meio da estática: 'um... quatro... um... um...'", facts: ['data_1411'],
  },
  {
    id: 'vidro', hit: [NX - 0.08, 1.75, -0.55, 0.15, 0.9, 0.75], stand: [NX - 0.8, -0.35], needFlag: 'cabine_aberta',
    text: "Riscado no vidro, por dentro: 'Três apitos não são para ti.'", frases: ['apitos'],
  },
  {
    id: 'suporte', hit: [NX - 2.07, 1.5, -1.3, 0.5, 0.45, 0.3], stand: [NX - 2.07, -0.4], needFlag: 'cabine_aberta',
    text: 'Um suporte para o horário. Vazio.', facts: ['suporte_horario'],
    after: [{ flags: ['foto_suporte'], text: 'A fotografia do Custódio, presa no suporte do horário. Sorri para a linha.' }],
  },
  {
    // chão do túnel (só quando sais na paragem da V3)
    id: 'chao_tunel', img: 'img_sinal_giz', tunnel: true, hit: [0, -0.8, -2.3, 3, 0.2, 1.2], stand: [0, -2.3],
    text: 'Cascalho, pó e escuro. As almas já se levantaram lá dentro.',
    actions: [{ id: 'desenhar', label: 'Desenhar o signo com o giz', cost: 1, needItem: 'giz', notFlag: 'saimao', effect: 'saimao' }],
    after: [{ flags: ['saimao'], text: 'O signo está no chão, à tua volta. Dentro do signo ninguém te toca.' }],
  },
];

// Usar itens em objetos (estação e comboio).
export const TRAIN_USES = [
  { item: 'chave_triangular', on: 'porta_cabine', cost: 1, flag: 'cabine_aberta', notFlag: 'cabine_aberta', effect: 'abrir_cabine', done: 'A chave entra e roda. A porta da cabine abre-se para dentro.' },
  { item: 'chave_quadrada', on: 'alavanca', cost: 1, when: 'tunelParado', notFlag: 'portas_tunel', flag: 'portas_tunel', effect: 'abrir_tunel', done: 'A alavanca desce até ao fim. As portas abrem-se para o escuro do túnel.' },
  { item: 'chave_quadrada', on: 'alavanca', otherwise: 'A chave roda, a alavanca desce. Nada. Não pára. Nunca pára.' },
  { item: 'giz', on: 'mapa', cost: 1, flag: 'mapa_decalque', notFlag: 'mapa_decalque', effect: 'decalque', done: 'Esfregas o giz por cima do papel. As letras raspadas aparecem: ALVORADA.' },
  { item: 'fotografia', on: 'suporte', cost: 1, take: 'fotografia', flag: 'foto_suporte', done: 'Prendes a fotografia no suporte do horário. O Custódio sorri para a linha.' },
  { item: 'fotografia', on: 'gancho', otherwise: 'Não. A fotografia não vai lá fora.' },
  { item: 'giz', on: 'chao_tunel', cost: 1, notFlag: 'saimao', effect: 'saimao', done: '' },
];

// Inês (V3+). Falas do GUIÃO; as ações gastam fósforo.
export const INES = {
  first: 'Também perdeste o autocarro? ... Este comboio cheira a hospital.',
  souls: 'Quem são estas pessoas? Porque é que têm jornais na cara?',
  dark: 'Não me deixes aqui. Por favor.',
  lit: 'Obrigada. Não apagues. Por favor, não apagues.',
  holding: 'Está quente. Porque é que está quente?',
  follow: 'Vou contigo. Não fico aqui sozinha.',
  actions: [
    { id: 'luz', label: 'Dar-lhe luz (riscar um fósforo)', cost: 1, when: 'apagao', notFlag: 'ines_luz', flag: 'ines_luz', done: 'Ela segura o fósforo com as duas mãos. A chama treme, mas aguenta.' },
    { id: 'segura', label: 'Segura isto um segundo.', cost: 1, needFlag: 'lanterna_na_mao', minLoop: 3, effect: 'troca', done: 'Ela pega na lanterna sem pensar. Os dedos dela ficam brancos.' },
  ],
};
