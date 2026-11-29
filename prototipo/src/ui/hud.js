// HUD discreto (relógio, volta, fósforos, gás), legendas, botão "?" com os comandos e tutorial de 3 dicas.
import { typewriter } from './typewriter.js';

export function createHud(TXT, touch) {
  const $ = (id) => document.getElementById(id);
  const els = {
    hud: $('hud'), clock: $('hudClock'), loop: $('hudLoop'), matches: $('hudMatches'), gas: $('gas'), gasFill: $('gasFill'),
    msg: $('msg'), btn: $('btnLighter'), joy: $('joy'), knob: $('joyKnob'), help: $('help'), helpBtn: $('btnHelp'), tip: $('tip'),
  };
  els.btn.setAttribute('aria-label', TXT.lighterBtn);
  els.helpBtn.setAttribute('aria-label', TXT.helpBtn);
  els.help.querySelector('h2').textContent = TXT.helpTitle;
  els.help.querySelector('dl').innerHTML = (touch ? TXT.helpTouch : TXT.helpDesk).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  els.help.querySelector('button').textContent = TXT.close;
  let msgTimer = 0, queue = [], lastMatches = -1, tw = null, lastClock = '';

  const setHelp = (on) => {
    els.help.classList.toggle('on', on);
    els.helpBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
  };
  els.helpBtn.addEventListener('click', () => setHelp(!els.help.classList.contains('on')));
  els.help.querySelector('button').addEventListener('click', () => setHelp(false));
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyH' || e.key === '?') setHelp(!els.help.classList.contains('on'));
    if (e.code === 'Escape' && els.help.classList.contains('on')) { e.preventDefault(); setHelp(false); }
  });

  // Uma caixa de cada vez: um acontecimento esconde a dica do tutorial, que volta quando ele acaba.
  function next() {
    const n = queue.shift();
    if (!n) { els.tip.classList.remove('held'); return; }
    els.tip.classList.add('held');
    els.msg.classList.add('on');
    if (tw) tw.cancel();
    tw = typewriter(els.msg, n.t, 40);
    msgTimer = n.dur + n.t.length / 40;
  }

  const hud = {
    els,
    get helpOpen() { return els.help.classList.contains('on'); },
    setVisible(on) { els.hud.classList.toggle('hidden', !on); },
    say(lines, dur = 2.4) {
      queue = (Array.isArray(lines) ? lines : [lines]).map((t) => ({ t, dur }));
      msgTimer = 0;
      next();
    },
    update(dt, s) {
      if (msgTimer > 0) {
        msgTimer -= dt;
        if (msgTimer <= 0.5) els.msg.classList.remove('on');
        if (msgTimer <= 0) next();
      } else if (!els.msg.classList.contains('on')) els.tip.classList.remove('held');
      const ck = s.clock + (Math.floor(s.t) % 2); // só mexe no DOM quando muda (antes era a cada fotograma)
      if (ck !== lastClock) { lastClock = ck; els.clock.innerHTML = s.clock.replace(':', `<i class="${Math.floor(s.t) % 2 ? 'off' : ''}">:</i>`); }
      els.loop.textContent = `${TXT.loop} ${s.loop}`;
      if (s.matches !== lastMatches) {
        lastMatches = s.matches;
        els.matches.innerHTML = Array.from({ length: Math.max(4, s.matches) }, (_, i) => `<b class="${i < s.matches ? '' : 'used'}"></b>`).join('');
        els.matches.setAttribute('aria-label', `${TXT.matches}: ${s.matches}`);
      }
      els.gasFill.style.transform = `scaleX(${Math.max(0, s.lighter.gas / s.lighter.max)})`;
      els.gas.classList.toggle('low', s.lighter.gas < 15);
      els.gas.classList.toggle('lit', s.lighter.on);
      els.btn.classList.toggle('lit', s.lighter.on);
    },
    // Dica do tutorial (não bloqueia). Devolve controlo para a fechar.
    tip(text) {
      els.tip.classList.toggle('held', els.msg.classList.contains('on'));
      els.tip.classList.add('on');
      const p = els.tip.querySelector('p');
      const t = typewriter(p, text, 40);
      return { close() { t.cancel(); els.tip.classList.remove('on'); } };
    },
  };
  return hud;
}
