// Ecrãs fora do jogo (pedido original §8 e §10): aviso de conteúdo → título → (corrida) → jogo; créditos; finais.
// Título: "ÚLTIMO COMBOIO" sobre img_titulo com nevoeiro e faróis ao fundo; Continuar / Novo jogo / Definições /
// Créditos; finais encontrados. Final: cena em imagens com texto à máquina, depois "Final N de 4".
import { filteredImage } from './imagefx.js';
import { typewriter } from './typewriter.js';

// Markdown mínimo (títulos, listas, parágrafos) para os créditos; o texto entra como texto, nunca como HTML.
function mdToNodes(md) {
  const frag = document.createDocumentFragment();
  let ul = null;
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { ul = null; continue; }
    const clean = (s) => s.replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    let el;
    if (/^#{1,6}\s/.test(line)) { ul = null; el = document.createElement(line.startsWith('# ') ? 'h3' : 'h4'); el.textContent = clean(line.replace(/^#+\s/, '')); frag.appendChild(el); continue; }
    if (/^[-*]\s/.test(line)) {
      if (!ul) { ul = document.createElement('ul'); frag.appendChild(ul); }
      el = document.createElement('li'); el.textContent = clean(line.slice(2)); ul.appendChild(el); continue;
    }
    ul = null;
    el = document.createElement('p'); el.textContent = clean(line); frag.appendChild(el);
  }
  return frag;
}

export function createScreens(TXT, settings, ENDINGS) {
  const $ = (id) => document.getElementById(id);
  const warn = $('warnScreen'), start = $('start'), credits = $('credits'), ending = $('ending'), confirmEl = $('confirm');
  warn.querySelector('.ws-t').textContent = TXT.warnLong;
  warn.querySelector('.ws-s').textContent = TXT.warnSub;
  $('wsOk').textContent = TXT.warnOk;
  $('stContinue').textContent = TXT.menuContinue;
  $('stEnter').textContent = TXT.menuNew;
  $('stSettings').textContent = TXT.pSettings;
  $('stCredits').textContent = TXT.menuCredits;
  credits.querySelector('.cr-back').textContent = TXT.back;
  confirmEl.querySelector('p').textContent = TXT.newGameConfirm;
  confirmEl.querySelector('.cf-yes').textContent = TXT.newGameYes;
  confirmEl.querySelector('.cf-no').textContent = TXT.cancel;

  // fundo do título: a imagem com o filtro do jogo
  filteredImage('img_titulo').then((c) => { const bg = $('stBg'); bg.textContent = ''; bg.appendChild(c); }).catch(() => {});

  function endingsList(found) {
    const box = $('stEndings');
    box.textContent = '';
    const h = document.createElement('p');
    h.className = 'en-h';
    h.textContent = TXT.endingsFound.replace('{n}', found.length);
    box.appendChild(h);
    const ul = document.createElement('ul');
    for (const e of ENDINGS) {
      const li = document.createElement('li');
      const got = found.includes(e.n);
      li.className = got ? 'got' : '';
      li.textContent = `${e.n}. ${got ? e.titulo : '???'}`;
      ul.appendChild(li);
    }
    box.appendChild(ul);
  }

  function showTitle(meta) {
    const progress = meta.introSeen || Object.keys(meta.clues).length > 0 || meta.endings.length > 0;
    $('stContinue').hidden = !progress;
    endingsList(meta.endings);
    document.body.classList.add('out');
    start.classList.remove('off');
    ($('stContinue').hidden ? $('stEnter') : $('stContinue')).focus({ preventScroll: true });
  }
  const hideTitle = () => { start.classList.add('off'); document.body.classList.remove('out'); };

  function ask() {
    return new Promise((res) => {
      confirmEl.classList.add('on');
      const done = (v) => { confirmEl.classList.remove('on'); res(v); };
      confirmEl.querySelector('.cf-yes').onclick = () => done(true);
      confirmEl.querySelector('.cf-no').onclick = () => done(false);
      confirmEl.querySelector('.cf-no').focus();
    });
  }

  let creditsLoaded = false;
  async function showCredits() {
    const box = credits.querySelector('.cr-scroll');
    if (!creditsLoaded) {
      creditsLoaded = true;
      box.textContent = '';
      const h = document.createElement('h2'); h.textContent = TXT.creditsTitle; box.appendChild(h);
      const by = document.createElement('p'); by.className = 'cr-by'; by.textContent = TXT.creditsBy; box.appendChild(by);
      for (const [t, lines] of TXT.creditsSections) {
        const s = document.createElement('h3'); s.textContent = t; box.appendChild(s);
        const ul = document.createElement('ul');
        for (const l of lines) { const li = document.createElement('li'); li.textContent = l; ul.appendChild(li); }
        box.appendChild(ul);
      }
      for (const [file, title] of [['assets/imagens/CREDITOS_IMAGENS.md', TXT.creditsImages], ['assets/CREDITOS_AUDIO.md', TXT.creditsAudio]]) {
        const s = document.createElement('h3'); s.className = 'cr-file'; s.textContent = title; box.appendChild(s);
        try {
          const md = await (await fetch(file)).text();
          const div = document.createElement('div'); div.className = 'cr-md';
          div.appendChild(mdToNodes(md.replace(/^# .*\n/, '')));
          box.appendChild(div);
        } catch (e) { const p = document.createElement('p'); p.textContent = file; box.appendChild(p); }
      }
    }
    box.scrollTop = 0;
    credits.classList.remove('off');
    credits.querySelector('.cr-back').focus({ preventScroll: true });
    return new Promise((res) => {
      const back = () => { credits.classList.add('off'); window.removeEventListener('keydown', esc); res(); };
      const esc = (e) => { if (e.code === 'Escape') { e.preventDefault(); back(); } };
      credits.querySelector('.cr-back').onclick = back;
      window.addEventListener('keydown', esc);
    });
  }

  // ---------- final: diapositivos (imagem + texto à máquina) e cartão "Final N de 4" ----------
  async function showEnding(n, { slides, found }) {
    const img = ending.querySelector('.ed-img'), txt = ending.querySelector('.ed-text'), card = ending.querySelector('.ed-card');
    ending.classList.add('on');
    document.body.classList.add('out');
    card.hidden = true;
    // todas as imagens do final preparadas no Worker logo à entrada: a troca de diapositivo não espera nem congela
    for (const s of slides) if (s.img) filteredImage(s.img);
    for (const s of slides) {
      img.textContent = '';
      if (s.img) { const c = await filteredImage(s.img); img.appendChild(c); }
      img.classList.toggle('white', !!s.white);
      img.classList.remove('anim'); void img.offsetWidth;
      if (!settings.reduceMotion) img.classList.add('anim');
      txt.textContent = '';
      const lines = [].concat(s.text);
      for (let i = 0; i < lines.length; i++) {
        const p = document.createElement('p');
        txt.appendChild(p);
        await new Promise((res) => {
          const tw = typewriter(p, lines[i], 34, res);
          const skip = (e) => { if (e.type === 'keydown' && !['Space', 'Enter'].includes(e.code)) return; e.preventDefault(); tw.complete(); };
          ending.addEventListener('pointerdown', skip, { once: true });
          window.addEventListener('keydown', skip, { once: true });
        });
        if (s.pause) await new Promise((r) => setTimeout(r, s.pause * 1000));
      }
      await waitAdvance(1.2);
    }
    // cartão final
    img.textContent = ''; txt.textContent = '';
    const e = ENDINGS.find((x) => x.n === n);
    card.querySelector('.ed-title').textContent = e.titulo;
    card.querySelector('.ed-n').textContent = TXT.endingOf.replace('{n}', n);
    card.querySelector('.ed-found').textContent = TXT.endingsFound.replace('{n}', found.length);
    card.querySelector('.ed-credits').textContent = TXT.menuCredits;
    card.querySelector('.ed-title-btn').textContent = TXT.toTitle;
    card.hidden = false;
    // os botões só aceitam toque/tecla passado um instante: o Espaço que avançou a última imagem não salta o cartão
    const cardBtns = card.querySelectorAll('button');
    cardBtns.forEach((x) => { x.disabled = true; });
    await new Promise((r) => setTimeout(r, 1200));
    cardBtns.forEach((x) => { x.disabled = false; });
    card.querySelector('.ed-title-btn').focus({ preventScroll: true });
    const choice = await new Promise((res) => {
      card.querySelector('.ed-credits').onclick = () => res('creditos');
      card.querySelector('.ed-title-btn').onclick = () => res('titulo');
    });
    ending.classList.remove('on');
    return choice;
  }
  function waitAdvance(min) {
    return new Promise((res) => {
      const t0 = performance.now();
      const go = (e) => {
        if (e.type === 'keydown' && !['Space', 'Enter', 'Escape'].includes(e.code)) return;
        if (performance.now() - t0 < min * 1000) return;
        e.preventDefault();
        ending.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go);
        res();
      };
      ending.addEventListener('pointerdown', go);
      window.addEventListener('keydown', go);
    });
  }

  return {
    warn, start, showTitle, hideTitle, ask, showCredits, showEnding,
    get endingOpen() { return ending.classList.contains('on'); },
  };
}
