// Interações com objetos (JS puro): o que se vê, que ações estão disponíveis e o efeito de cada uma.
// ctx (opcional): { facts, lit: o objeto está iluminado, cond(nome): condições do mundo, ready: cenas já desenhadas }
import { spendMatch, addItem, hasItem, removeItem, variantFor, addMatches } from './run.js';

const doneFlag = (o, a) => `acao_${o.id}_${a.id}`;

function allowed(a, o, run, ctx) {
  return !(a.once && run.flags[doneFlag(o, a)]) &&
    (!a.needFlag || [].concat(a.needFlag).every((f) => run.flags[f])) &&
    (!a.notFlag || ![].concat(a.notFlag).some((f) => run.flags[f])) &&
    (!a.needItem || hasItem(run, a.needItem)) &&
    (!a.minLoop || run.loop >= a.minLoop) &&
    (!a.needLit || ctx.lit) &&
    (!a.when || (ctx.cond && ctx.cond(a.when)));
}

export function viewObject(obj, run, ctx = {}) {
  let o = variantFor(obj, run.loop, ctx.ready);
  if (o.lit && ctx.lit) o = { ...o, ...o.lit }; // variante com luz (ex.: bilhetes das almas, cara do Custódio)
  let text = o.text;
  for (const af of o.after || []) if (af.flags.every((f) => run.flags[f])) text = af.text;
  const actions = (o.actions || []).filter((a) => allowed(a, o, run, ctx));
  return { ...o, text, actions };
}

// Faz uma ação forte. input: o que o jogador escreveu (quando a ação pede código ou palavra).
// Devolve { ok, reason?, failed?, text, gave?, effect? }
export function doAction(obj, actionId, run, input, ctx = {}) {
  const o = viewObject(obj, run, ctx);
  const a = (o.actions || []).find((x) => x.id === actionId);
  if (!a) return { ok: false, reason: 'sem_acao' };
  if (a.cost && !spendMatch(run, a.cost)) return { ok: false, reason: 'sem_fosforos' };
  if (a.input && String(input || '').toUpperCase() !== String(a.input.answer).toUpperCase()) {
    if (a.input.anyWord) return { ok: true, failed: true, text: a.fail || '', effect: a.effect, input };
    return { ok: true, failed: true, text: a.fail || '' };
  }
  if (a.take) removeItem(run, a.take);
  if (a.give) addItem(run, a.give);
  if (a.flag) for (const f of [].concat(a.flag)) run.flags[f] = true;
  if (a.matches) addMatches(run, a.matches);
  if (a.bonus) run.nextBonus += a.bonus;
  if (a.once) run.flags[doneFlag(o, a)] = true;
  return { ok: true, text: a.done || '', gave: a.give, effect: a.effect, input };
}

// Usar um item do inventário num objeto. USES: [{ item, on, cost, flag, take, give, done, loop, when, otherwise, effect }]
// "when": condição do mundo (ctx.cond); se não se cumprir e houver "otherwise", mostra esse texto sem gastar nada.
export function useItemOn(itemId, obj, run, USES, ctx = {}) {
  const cands = USES.filter((x) => x.item === itemId && x.on === obj.id && (!x.loop || x.loop.includes(run.loop)) && (!x.notFlag || !run.flags[x.notFlag]));
  const u = cands.find((x) => !x.otherwise && (!x.when || (ctx.cond && ctx.cond(x.when))));
  if (!u) {
    const o = cands.find((x) => x.otherwise);
    return o ? { ok: true, free: true, text: o.otherwise } : { ok: false, reason: 'nao_serve' };
  }
  if (u.cost && !spendMatch(run, u.cost)) return { ok: false, reason: 'sem_fosforos' };
  if (u.take) removeItem(run, u.take);
  if (u.give) addItem(run, u.give);
  if (u.flag) run.flags[u.flag] = true;
  return { ok: true, text: u.done || '', rule: u, effect: u.effect };
}
