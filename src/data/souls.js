// As seis almas do Regional 4413 (GUIÃO §7). Todas na carruagem 3, nos lugares do acidente.
// lugar: número do banco na carruagem 3 (ver src/render/train.js, out.seats). modelo: corpo Quaternius.
export const SOULS = [
  { id: 'maria', nome: 'Maria do Céu Lopes', lugar: 4, img: 'ret_alma_maria', modelo: 'woman', bilhete: 'Ia ver o neto nascer.' },
  { id: 'joaquim', nome: 'Joaquim Ventura', lugar: 9, img: 'ret_alma_joaquim', modelo: 'business', bilhete: 'Comprou dois bilhetes. Ela não queria ir.' },
  { id: 'rita', nome: 'Rita Ventura', lugar: 10, img: 'ret_alma_rita', modelo: 'woman', bilhete: 'Dezassete anos. Uma cassete no bolso.' },
  { id: 'padre', nome: 'Padre Armindo Sá', lugar: 13, img: 'ret_alma_padre', modelo: 'business', bilhete: 'Ia dar a extrema-unção a alguém em Vila Fria. Chegou tarde a tudo.' },
  { id: 'fernando', nome: 'Fernando Gil', lugar: 15, img: 'ret_alma_fernando', modelo: 'business', bilhete: 'Tinha três dias de licença.' },
  { id: 'laura', nome: 'Laura Pinto', lugar: 21, img: 'ret_alma_laura', modelo: 'woman', bilhete: 'Corrigia testes no comboio. A caneta ainda está na mão.' },
];

// Texto ao examinar uma alma. lit: há luz suficiente para ler o bilhete (só na V5).
export function soulView(s, loop, lit) {
  if (loop === 5) {
    if (lit) return { text: `No colo, um bilhete: ${s.nome}, lugar ${s.lugar}. ${s.bilhete}`, facts: ['nome_' + s.id], read: true };
    return { text: 'No colo, um bilhete. Está escuro demais para o ler.' };
  }
  if (loop === 4 || loop === 6) return { text: 'De pé, no corredor. O jornal colado à cara mexe-se como se respirasse.' };
  return { text: 'Um jornal colado à cara. Não respira. Está sentada no lugar ' + s.lugar + '.' };
}
