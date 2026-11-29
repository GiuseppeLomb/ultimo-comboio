// Itens do inventário. "img" abre a imagem ao Examinar (com Ler mais); sem img, o exame é só o texto.
// modelo: forma low-poly desenhada em src/ui/inventory.js
export const ITEMS = {
  chave_triangular: { nome: 'Chave triangular', texto: 'Ferro frio. Abre portas que não são para passageiros.', modelo: 'chaveTri' },
  chave_quadrada: { nome: 'Chave quadrada', texto: 'Pequena, de latão. Serve numa fechadura de serviço.', modelo: 'chaveQuad' },
  giz: { nome: 'Giz', texto: 'Um pau de giz branco. Desfaz-se nos dedos.', modelo: 'giz' },
  livro_servico: {
    nome: 'Livro de serviço', modelo: 'livro', img: 'img_livro_servico',
    texto: 'O livro de serviço do Custódio. Letra apertada, cada vez mais torta.',
    more: '14-11-83. A curva. Seis. Eu fiquei.\n\nA lanterna não se apaga. Quem a segura conduz.\n\nTodas as noites às 23:59 eles sobem. Não pagam bilhete. Já pagaram.\n\nTrês apitos chamam quem vai ficar.\n\nO fim da linha é quando o sol nasce.\n\n[falta uma página]\n\n[falta uma página]\n\nPerdoem-me. Não aguento mais conduzir.',
    facts: ['livro_lido', 'tres_apitos'], frases: ['sol'],
  },
  fotografia: {
    nome: 'Fotografia', modelo: 'foto', img: 'img_fotografia_custodio',
    texto: 'O Custódio, novo, de farda, a sorrir.', more: "Atrás, a lápis: 'Para a Irene, que me espera sempre.'",
  },
  cartao: { nome: 'Cartão de maquinista', modelo: 'cartao', img: 'img_cartao_maquinista', texto: 'Custódio Queirós. Maquinista de 1.ª. Escala: Regional 4413.' },
};

// Combinações do inventário (por agora nenhuma faz sentido na história; o motor está pronto)
export const COMBOS = [];
