// O que fica entre tentativas (GUIÃO §5): caderno (pistas, factos, frases), finais encontrados, definições.
// Serializável para localStorage. JS puro.
export const DEFAULT_SETTINGS = { volume: 0.9, muted: false, goreReduced: false, textSize: 1, reduceMotion: false };

export function newMeta() {
  return { v: 1, clues: {}, facts: {}, phrases: {}, endings: [], introSeen: false, tutorialDone: false, settings: { ...DEFAULT_SETTINGS } };
}

// Regista uma pista (tudo o que se examinou). entry: {img, text, loop}
export function addClue(meta, id, entry) {
  const isNew = !meta.clues[id];
  meta.clues[id] = { ...entry, order: isNew ? Object.keys(meta.clues).length : meta.clues[id].order };
  return isNew;
}

// Factos aprendidos; desbloqueiam o sentido das frases (PHRASES: [{id, needs:[factos]}]).
// Devolve as frases que ganharam sentido agora.
export function learn(meta, facts, PHRASES) {
  for (const f of [].concat(facts || [])) meta.facts[f] = true;
  const gained = [];
  for (const p of PHRASES) {
    const st = meta.phrases[p.id];
    if (!st || st.meaning) continue;
    if (p.needs.every((f) => meta.facts[f])) { st.meaning = true; gained.push(p.id); }
  }
  return gained;
}

// Uma frase passa a constar do caderno (a cinzento) quando é vista.
export function seePhrase(meta, id) {
  if (!meta.phrases[id]) { meta.phrases[id] = { meaning: false }; return true; }
  return false;
}

export function addEnding(meta, n) { if (!meta.endings.includes(n)) meta.endings.push(n); }

export function serialize(meta) { return JSON.stringify(meta); }
export function deserialize(s) {
  const m = newMeta();
  try {
    const o = JSON.parse(s);
    if (o && o.v === 1) return { ...m, ...o, settings: { ...m.settings, ...(o.settings || {}) } };
  } catch (e) { /* gravação estragada: começa de novo */ }
  return m;
}
