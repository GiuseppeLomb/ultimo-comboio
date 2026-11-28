// Interações com objetos (JS puro): o que se vê, que ações estão disponíveis e o efeito de cada uma.
import { spendMatch, addItem, hasItem, removeItem, variantFor } from './run.js';

const doneFlag = (o, a) => `acao_${o.id}_${a.id}`;

export function viewObject(obj, run) {
  const o = variantFor(obj, run.loop);
  let text = o.text;
  for (const af of o.after || []) if (af.flags.every((f) => run.flags[f])) text = af.text;
  const actions = (o.actions || []).filter((a) =>
    !(a.once && run.flags[doneFlag(o, a)]) &&
    (!a.needFlag || run.flags[a.needFlag]) &&
    (!a.notFlag || !run.flags[a.notFlag]) &&
    (!a.needItem || hasItem(run, a.needItem)));
  return { ...o, text, actions };
}

// Faz uma ação forte. input: o que o jogador escreveu (quando a ação pede código).
// Devolve { ok, reason?, failed?, text, gave? }
export function doAction(obj, actionId, run, input) {
  const o = variantFor(obj, run.loop);
  const a = (o.actions || []).find((x) => x.id === actionId);
  if (!a) return { ok: false, reason: 'sem_acao' };
  if (a.cost && !spendMatch(run, a.cost)) return { ok: false, reason: 'sem_fosforos' };
  if (a.input && String(input || '') !== a.input.answer) return { ok: true, failed: true, text: a.fail || '' };
  if (a.take) removeItem(run, a.take);
  if (a.give) addItem(run, a.give);
  if (a.flag) run.flags[a.flag] = true;
  if (a.once) run.flags[doneFlag(o, a)] = true;
  return { ok: true, text: a.done || '', gave: a.give };
}

// Usar um item do inventário num objeto. USES: [{ item, on, cost, flag, take, give, done }]
export function useItemOn(itemId, obj, run, USES) {
  const u = USES.find((x) => x.item === itemId && x.on === obj.id && (!x.loop || x.loop.includes(run.loop)));
  if (!u) return { ok: false, reason: 'nao_serve' };
  if (u.cost && !spendMatch(run, u.cost)) return { ok: false, reason: 'sem_fosforos' };
  if (u.take) removeItem(run, u.take);
  if (u.give) addItem(run, u.give);
  if (u.flag) run.flags[u.flag] = true;
  return { ok: true, text: u.done || '', rule: u };
}
