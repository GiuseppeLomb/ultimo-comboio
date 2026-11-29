// Caderno (C): Pistas (tudo o que se examinou), Frases (cinzento → branco com o sentido), Finais (4; o secreto é ???).
export function createNotebook(TXT, PHRASES, ENDINGS, getMeta, onClue) {
  const el = document.createElement('div');
  el.id = 'nb';
  el.setAttribute('role', 'dialog');
  el.innerHTML = `<div class="nb-panel"><div class="nb-tabs" role="tablist"></div><div class="nb-body"></div><button type="button" class="big nb-close"></button></div>`;
  document.body.appendChild(el);
  const tabs = el.querySelector('.nb-tabs'), body = el.querySelector('.nb-body');
  el.querySelector('.nb-close').textContent = TXT.close;
  let tab = 'pistas', resolve = null;
  const TABS = [['pistas', TXT.nbClues], ['frases', TXT.nbPhrases], ['finais', TXT.nbEndings]];
  tabs.innerHTML = TABS.map(([k, l]) => `<button type="button" role="tab" data-t="${k}">${l}</button>`).join('');
  tabs.querySelectorAll('button').forEach((b) => (b.onclick = () => { tab = b.dataset.t; draw(); }));
  el.querySelector('.nb-close').onclick = () => close();

  function draw() {
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === tab ? 'true' : 'false'));
    const meta = getMeta();
    body.textContent = '';
    if (tab === 'pistas') {
      const list = Object.entries(meta.clues).sort((a, b) => a[1].order - b[1].order);
      if (!list.length) body.innerHTML = `<p class="nb-empty">${TXT.nbNone}</p>`;
      for (const [id, c] of list) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'nb-clue';
        b.textContent = c.text;
        b.onclick = () => { close(); onClue(id); };
        body.appendChild(b);
      }
    } else if (tab === 'frases') {
      const seen = PHRASES.filter((p) => meta.phrases[p.id]);
      if (!seen.length) body.innerHTML = `<p class="nb-empty">${TXT.nbNone}</p>`;
      for (const p of seen) {
        const d = document.createElement('div');
        const ok = meta.phrases[p.id].meaning;
        d.className = 'nb-phrase' + (ok ? ' ok' : '');
        d.innerHTML = '<p></p>' + (ok ? '<small></small>' : '');
        d.querySelector('p').textContent = p.texto;
        if (ok) d.querySelector('small').textContent = p.sentido;
        body.appendChild(d);
      }
    } else {
      for (const e of ENDINGS) {
        const found = meta.endings.includes(e.n);
        const d = document.createElement('div');
        d.className = 'nb-end' + (found ? ' ok' : '');
        d.innerHTML = `<b>${e.n}</b><span></span>`;
        d.querySelector('span').textContent = found ? e.titulo : e.secreto ? '???' : '—';
        if (!found && e.pista) {
          const h = document.createElement('button');
          h.type = 'button'; h.className = 'nb-hint'; h.textContent = TXT.nbHint;
          h.onclick = () => { h.replaceWith(Object.assign(document.createElement('em'), { textContent: e.pista })); };
          d.appendChild(h);
        }
        body.appendChild(d);
      }
    }
  }
  function close() {
    el.classList.remove('on');
    const r = resolve; resolve = null;
    if (r) r();
  }
  window.addEventListener('keydown', (e) => {
    if (!resolve) return;
    if (e.code === 'Escape' || e.code === 'KeyC') { e.preventDefault(); close(); }
  });
  return {
    get open() { return !!resolve; },
    show(t) { if (t) tab = t; el.classList.add('on'); draw(); const b = el.querySelector('.nb-tabs button[aria-selected=true]') || el.querySelector('button'); if (b) b.focus({ preventScroll: true }); return new Promise((r) => { resolve = r; }); },
    close,
  };
}
