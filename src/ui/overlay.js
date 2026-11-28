// Camada de interação: imagem em ecrã inteiro (zoom lento) + texto à máquina de escrever + Ler mais.
// Clicar completa a frase; clicar de novo avança/fecha.
import { filteredImage, grainDataURL } from './imagefx.js';
import { typewriter } from './typewriter.js';

export function createOverlay(TXT, settings) {
  const el = document.createElement('div');
  el.id = 'ov';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="ov-img"><div class="ov-zoom"></div><div class="ov-grain"></div></div>
    <div class="ov-box"><p class="ov-text"></p><div class="ov-act"><button type="button" class="ov-more"></button><span class="ov-next" aria-hidden="true"></span></div></div>`;
  document.body.appendChild(el);
  const zoom = el.querySelector('.ov-zoom'), textEl = el.querySelector('.ov-text');
  const moreBtn = el.querySelector('.ov-more'), next = el.querySelector('.ov-next');
  el.querySelector('.ov-grain').style.backgroundImage = `url(${grainDataURL()})`;
  moreBtn.textContent = TXT.more;
  let tw = null, cur = null, resolve = null, minUntil = 0, showingMore = false;

  function setText(t) {
    next.classList.remove('on');
    tw = typewriter(textEl, t, 40, () => next.classList.add('on'));
  }
  function close() {
    if (!cur) return;
    if (tw) tw.cancel();
    el.classList.remove('on', 'shock');
    const r = resolve;
    cur = null; resolve = null;
    if (r) r();
  }
  function advance() {
    if (!cur) return;
    if (tw && !tw.done) { tw.complete(); return; }
    if (performance.now() < minUntil) return;
    close();
  }
  el.addEventListener('pointerdown', (e) => {
    if (e.target === moreBtn) return;
    e.preventDefault();
    advance();
  });
  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!cur || !cur.more || showingMore) return;
    showingMore = true;
    moreBtn.hidden = true;
    setText(cur.more);
  });
  window.addEventListener('keydown', (e) => {
    if (!cur) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advance(); }
    else if (e.code === 'Escape') { if (performance.now() >= minUntil) close(); }
  });

  return {
    get open() { return !!cur; },
    // o: {img, text, more, shock, minTime}
    async show(o) {
      cur = o; showingMore = false;
      const canvas = await filteredImage(o.img, { gore: o.shock && settings.goreReduced ? 1 : 0 });
      zoom.textContent = '';
      zoom.appendChild(canvas);
      zoom.classList.toggle('portrait', o.img.startsWith('ret_'));
      zoom.classList.remove('anim');
      void zoom.offsetWidth;
      if (!settings.reduceMotion) zoom.classList.add('anim');
      moreBtn.hidden = !o.more;
      el.classList.toggle('shock', !!o.shock);
      el.classList.add('on');
      minUntil = performance.now() + (o.minTime || 0) * 1000;
      setText(o.text);
      return new Promise((r) => { resolve = r; });
    },
    close,
  };
}
