// Objetos clicáveis da estação. Textos do GUIÃO secção 7. Posições em metros.
// hit: [x, y, z, largura, altura, profundidade]; stand: onde o Nuno pára para ver.
// facts: o que se aprende ao examinar; frases: frases que passam a constar do caderno.
// actions: ações fortes (cost = fósforos). "once": desaparece depois de feita. needFlag / notFlag / needItem.
// after: [{ flags: [...], text }] troca o texto quando todas as flags estão ligadas (a última que serve).
// v: { volta: {...} } variantes por volta (fase 4).
export const OBJECTS = [
  {
    id: 'abilio', img: 'ret_abilio_jornais', hit: [-2.05, 0.6, -3.55, 2.0, 0.8, 0.9], stand: [-2.0, -2.65],
    text: 'Dorme. Cheira a ferro. Na mão, uma chave triangular.',
    actions: [{ id: 'chave', label: 'Tirar-lhe a chave', cost: 1, give: 'chave_triangular', flag: 'roubou_chave', once: true, sound: 'objetos/chaves', done: 'A mão abre-se sem resistência. Está fria. Muito fria.' }],
    after: [{ flags: ['roubou_chave'], text: 'Dorme. Cheira a ferro. A mão ficou aberta.' }],
  },
  {
    id: 'jornal', img: 'img_jornal_1983', hit: [-2.6, 0.05, -2.67, 0.6, 0.15, 0.5], stand: [-2.6, -2.1],
    text: 'DESCARRILAMENTO NA ERMIDA: SEIS MORTOS.', facts: ['acidente_1983'],
    more: '15 de novembro de 1983. O Regional 4413 saiu da Ermida às 23:59 com seis passageiros. Na Curva da Senhora saiu da linha a mais de 90 km/h, numa curva limitada a 40. Morreram Maria do Céu Lopes, 61 anos, costureira; Joaquim Ventura, 45, e a filha Rita, 17; o padre Armindo Sá, 70; Fernando Gil, 33, soldado de licença; Laura Pinto, 28, professora. O maquinista, Abílio Queirós, foi encontrado ileso na cabine, com a lanterna de serviço acesa na mão. Não soube explicar porque não travou.',
  },
  {
    id: 'banco', img: 'img_banco_sinal_saimao', hit: [-0.95, 0.72, -3.88, 0.42, 0.45, 0.2], stand: [-0.75, -2.95],
    text: 'Uma estrela dentro de um círculo, riscada à faca. E duas letras: A.Q.', facts: ['sinal_saimao'],
  },
  {
    id: 'grafito_signo', img: 'img_grafito_signo', hit: [-5.3, 1.16, -3.99, 1.7, 0.45, 0.16], stand: [-5.3, -3.2],
    text: 'Dentro do signo ninguém te toca.', frases: ['signo'],
  },
  {
    id: 'grafito_cara', img: 'img_grafito_cara', hit: [-2.05, 1.18, -3.99, 1.5, 0.4, 0.16], stand: [-2.05, -2.65],
    text: 'Não olhes para a cara de quem dorme.', frases: ['cara'],
  },
  {
    id: 'relogio', img: 'img_relogio_2359', hit: [5.5, 2.45, -3.95, 0.6, 0.6, 0.16], stand: [5.5, -3.2],
    text: '23:59. Não é tarde. É sempre agora.',
  },
  {
    id: 'horario', img: 'img_horario', hit: [8.65, 1.65, -3.95, 1.0, 0.9, 0.16], stand: [8.65, -3.2],
    text: 'Regional 4413 · 23:59 · Destino: ________',
  },
  {
    id: 'caixote', img: 'img_pagina_caixote', hit: [0.35, 0.45, -3.62, 0.6, 0.9, 0.6], stand: [0.35, -2.8],
    text: "Uma página arrancada: 'A luz vai à frente, não na mão.'", frases: ['luz'],
  },
  {
    id: 'poca', img: 'img_poca_reflexo', hit: [-8.4, 0.03, -0.7, 1.6, 0.12, 0.8], stand: [-8.4, -1.55],
    text: 'No reflexo, a cabine do comboio está vazia.',
  },
  {
    id: 'gaveta', img: 'img_gaveta', hit: [8.55, 0.85, -4.75, 0.7, 0.4, 0.7], stand: [8.55, -5.65],
    text: 'Um pau de giz. Uma chave quadrada, fria.',
    actions: [
      { id: 'giz', label: 'Levar o giz', cost: 1, give: 'giz', once: true, sound: 'objetos/papel_apanhar', done: 'O giz suja-te os dedos de branco.' },
      { id: 'chave', label: 'Levar a chave quadrada', cost: 1, give: 'chave_quadrada', once: true, sound: 'objetos/chaves', done: 'Pequena. Pesa mais do que devia.' },
    ],
    after: [
      { flags: ['acao_gaveta_giz'], text: 'Uma chave quadrada, fria. Pó onde estava o giz.' },
      { flags: ['acao_gaveta_chave'], text: 'Um pau de giz. A marca de uma chave no pó.' },
      { flags: ['acao_gaveta_giz', 'acao_gaveta_chave'], text: 'A gaveta está vazia. Cheira a pó.' },
    ],
  },
  {
    id: 'calendario', img: 'img_calendario_1983', hit: [4.6, 1.72, -8.28, 0.5, 0.7, 0.16], stand: [4.6, -7.3],
    text: 'Novembro de 1983. O dia 14 está riscado a vermelho, com força.', facts: ['data_1411'],
  },
  {
    id: 'cofre', img: 'img_cofre', hit: [8.92, 0.48, -7.92, 0.8, 0.96, 0.8], stand: [8.1, -6.9],
    text: "Um cofre pequeno, verde, pesado. Riscado na porta: 'Ela abre com o dia em que eu morri.'", frases: ['cofre'],
    actions: [
      { id: 'abrir', label: 'Rodar o código', cost: 1, input: { digits: 4, answer: '1411' }, flag: 'cofre_aberto', once: true, sound: 'objetos/cofre_rodar', done: 'Clique. A porta abre devagar. Lá dentro: um livro de serviço e uma fotografia.', fail: 'Nada. As rodas voltam ao zero.' },
      { id: 'livro', label: 'Levar o livro de serviço', cost: 1, give: 'livro_servico', needFlag: 'cofre_aberto', once: true, sound: 'objetos/livro_de_servico', done: 'Capa de pano, gasta nos cantos.' },
      { id: 'foto', label: 'Levar a fotografia', cost: 1, give: 'fotografia', needFlag: 'cofre_aberto', once: true, sound: 'objetos/papel_apanhar', done: 'Um homem novo, de farda. A sorrir.' },
    ],
    after: [
      { flags: ['cofre_aberto'], text: 'A porta do cofre está aberta.' },
      { flags: ['cofre_aberto', 'acao_cofre_livro', 'acao_cofre_foto'], text: 'O cofre está vazio. Só o cheiro a papel velho.' },
    ],
  },
  {
    id: 'telefone', img: 'img_telefone', hit: [6.37, 1.12, -4.62, 0.4, 0.2, 0.35], stand: [6.4, -5.55],
    text: 'Preto, pesado. Não dá sinal.',
  },
  {
    id: 'tv', img: 'img_tv_1', hit: [6.62, 1.0, -7.9, 0.55, 0.5, 0.5], stand: [7.3, -6.85], facts: ['acidente_1983'],
    text: 'Descarrilamento na Curva da Senhora. Seis mortos. O maquinista sobreviveu.',
    more: 'A composição saiu da linha numa curva limitada a 40 km/h. O maquinista, Abílio Queirós, 41 anos, não soube explicar porque não travou. A companhia ferroviária abriu um inquérito. O apeadeiro da Ermida vai ser encerrado.',
  },
];
