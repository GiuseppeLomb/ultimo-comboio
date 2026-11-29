// Camada de interação: imagem em ecrã inteiro (zoom lento) + texto à máquina de escrever + Ler mais
// + ações (as que gastam fósforo levam o fósforo desenhado) + código em rodas de dígitos.
// Clicar completa a frase; clicar de novo avança/fecha.
import { filteredImage, grainDataURL } from './imagefx.js';
import { typewriter } from './typewriter.js';

export function createOverlay(TXT, settings) {
  const el = document.createElement('div');
  el.id = 'ov';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.tabIndex = -1;
  el.innerHTML = `<div class="ov-img"><div class="ov-zoom"></div><div class="ov-grain"></div></div>
    <div class="ov-box"><p class="ov-text"></p>
      <div class="ov-input" hidden></div>
      <div class="ov-acts"></div>
      <div class="ov-act"><button type="button" class="ov-more"></button><span class="ov-next" aria-hidden="true"></span></div></div>`;
  document.body.appendChild(el);
  const zoom = el.querySelector('.ov-zoom'), textEl = el.querySelector('.ov-text');
  const moreBtn = el.querySelector('.ov-more'), next = el.querySelector('.ov-next');
  const acts = el.querySelector('.ov-acts'), inputEl = el.querySelector('.ov-input');
  el.querySelector('.ov-grain').style.backgroundImage = `url(${grainDataURL()})`;
  moreBtn.textContent = TXT.more;
  let tw = null, cur = null, resolve = null, minUntil = 0, showingMore = false, digits = null;

  function setText(t) {
    next.classList.remove('on');
    acts.classList.remove('on');
    tw = typewriter(textEl, t, 40, () => { next.classList.add('on'); acts.classList.add('on'); });
  }
  function close(result) {
    if (!cur) return;
    if (tw) tw.cancel();
    el.classList.remove('on', 'shock');
    const r = resolve;
    cur = null; resolve = null; digits = null;
    inputEl.hidden = true;
    if (r) r(result);
  }
  function advance() {
    if (!cur) return;
    if (tw && !tw.done) { tw.complete(); return; }
    if (performance.now() < minUntil || digits) return;
    close();
  }
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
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
    if (digits && !digits.letters && /^Digit\d$|^Numpad\d$/.test(e.code)) { e.preventDefault(); digits.type(e.code.slice(-1)); return; }
    if (digits && digits.letters && /^Key[A-Z]$/.test(e.code)) { e.preventDefault(); digits.type(e.code.slice(-1)); return; }
    if (digits && e.code === 'Backspace') { digits.back(); return; }
    if (digits && e.code === 'Enter') { digits.ok(); return; }
    // Espaço/Enter num botão focado (ação, Ler mais, rodas) ativam o botão; fora disso avançam o texto
    if ((e.code === 'Space' || e.code === 'Enter') && e.target && e.target.closest && e.target.closest('#ov button')) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advance(); }
    else if (e.code === 'Escape') { e.preventDefault(); if (performance.now() >= minUntil) close(); }
  });

  function renderActions(list) {
    acts.textContent = '';
    for (const a of list || []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ov-action' + (a.cost ? ' cost' : '');
      b.innerHTML = (a.cost ? '<i class="match" aria-hidden="true"></i>' : '') + `<span></span>`;
      b.querySelector('span').textContent = a.label;
      if (a.cost) b.setAttribute('aria-label', `${a.label} (${TXT.costMatch})`);
      b.addEventListener('click', (e) => { e.stopPropagation(); close({ action: a.id }); });
      acts.appendChild(b);
    }
  }

  async function open(o) {
    cur = o; showingMore = false;
    const canvas = o.img ? await filteredImage(o.img, { gore: o.shock && settings.goreReduced ? 1 : 0 }) : null;
    zoom.textContent = '';
    if (canvas) zoom.appendChild(canvas); // sem imagem: só o escuro
    zoom.classList.remove('anim');
    void zoom.offsetWidth;
    if (!settings.reduceMotion) zoom.classList.add('anim');
    moreBtn.hidden = !o.more;
    el.classList.toggle('shock', !!o.shock);
    el.classList.add('on');
    // leitores de ecrã: o diálogo leva o texto inteiro (o texto à máquina não é anunciado letra a letra)
    el.setAttribute('aria-label', [o.text, o.more].filter(Boolean).join(' '));
    el.focus({ preventScroll: true });
    minUntil = performance.now() + (o.minTime || 0) * 1000;
    renderActions(o.actions);
    setText(o.text);
  }

  return {
    get open() { return !!cur; },
    // o: {img, text, more, shock, minTime, actions:[{id,label,cost}]} → resolve com {action} ou undefined
    show(o) { return new Promise((r) => { resolve = r; open(o); }); },
    // Código: rodas de dígitos (ou de letras, com letters). Resolve com a string ou null (cancelar).
    code(o, n, letters = false) {
      const SYM = letters ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '0123456789';
      return new Promise((r) => {
        resolve = (res) => r(res && res.code !== undefined ? res.code : null);
        open({ ...o, actions: [] });
        const vals = Array(n).fill(0);
        let pos = 0;
        inputEl.hidden = false;
        inputEl.classList.toggle('letters', letters);
        inputEl.innerHTML = vals.map((_, i) => `<div class="wheel" data-i="${i}"><button type="button" class="up" aria-label="${TXT.up}">▲</button><b>${SYM[0]}</b><button type="button" class="dn" aria-label="${TXT.down}">▼</button></div>`).join('') +
          `<button type="button" class="ov-ok">${TXT.confirm}</button><button type="button" class="ov-cancel">${TXT.cancel}</button>`;
        const N = SYM.length;
        const draw = () => inputEl.querySelectorAll('.wheel').forEach((w, i) => { w.querySelector('b').textContent = SYM[vals[i]]; w.classList.toggle('sel', i === pos); });
        inputEl.querySelectorAll('.wheel').forEach((w, i) => {
          w.querySelector('.up').onclick = (e) => { e.stopPropagation(); vals[i] = (vals[i] + 1) % N; pos = i; draw(); if (cur && cur.onTurn) cur.onTurn(); };
          w.querySelector('.dn').onclick = (e) => { e.stopPropagation(); vals[i] = (vals[i] + N - 1) % N; pos = i; draw(); if (cur && cur.onTurn) cur.onTurn(); };
        });
        digits = {
          letters,
          type(d) { vals[pos] = SYM.indexOf(d); pos = Math.min(n - 1, pos + 1); draw(); if (cur && cur.onTurn) cur.onTurn(); },
          back() { pos = Math.max(0, pos - 1); draw(); },
          ok() { close({ code: vals.map((v) => SYM[v]).join('') }); },
        };
        inputEl.querySelector('.ov-ok').onclick = (e) => { e.stopPropagation(); digits.ok(); };
        inputEl.querySelector('.ov-cancel').onclick = (e) => { e.stopPropagation(); close(null); };
        draw();
      });
    },
    close,
  };
}
