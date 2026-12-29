// 小遊戲規則測試：node scripts/test-games.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const load = g => { const m = { exports: {} }; new Function('module', fs.readFileSync(path.join(__dirname, `../games/${g}/index.html`), 'utf8').match(/<script id="engine">([\s\S]*?)<\/script>/)[1])(m); return m.exports; };
const { seeded } = require('../games/common.js');
const sum = a => a.reduce((x, y) => x + y, 0);

// 找零：付的錢夠、找零正確，且畫面上的 6 種錢找得開
const C = load('change'), COINS = [500, 100, 50, 10, 5, 1];
const dp = [0]; for (let v = 1; v < 1000; v++) dp[v] = 1 + Math.min(...COINS.filter(c => c <= v).map(c => dp[v - c]));
for (let n = 0; n < 60000; n++) {
  const c = C.customer(n % 25), s = C.split(c.change);
  assert.strictEqual(c.total, sum(c.items.map(i => i.price * i.qty)));
  assert.strictEqual(sum(c.paid) - c.total, c.change);
  assert(c.change > 0 && c.change < 1000, `找零 ${c.change}`);
  assert(s.length === dp[c.change] && s.length <= 24 && s.every(m => COINS.includes(m)));
}
// 終極密碼：一定有人爆，範圍永遠包含密碼，輪流順序正確
const B = load('boom');
for (let g = 0; g < 20000; g++) {
  const p = 2 + g % 9, r = B.newRound(g % 2 ? 50 : 100, g % p); let turn = g % p, k = 0;
  for (;;) {
    assert(r.lo <= r.secret && r.secret <= r.hi && r.turn === turn);
    if (B.guess(r, r.lo + Math.floor(Math.random() * (r.hi - r.lo + 1)), p)) { assert.strictEqual(r.turn, turn); break; }
    turn = (turn + 1) % p; assert(++k < 100);
  }
}
// 聽牌：用另一種寫法（逐一列舉面子組合）核對答案
const M = load('mahjong');
const SETS = []; for (let i = 0; i < 34; i++) { SETS.push([i, i, i]); if (i < 27 && i % 9 < 7) SETS.push([i, i + 1, i + 2]); }
function win(h) {
  const c = Array(34).fill(0); h.forEach(t => c[t]++);
  const go = (left, from) => {
    if (!left) return c.some(x => x === 2);
    for (let s = from; s < SETS.length; s++) {
      SETS[s].forEach(t => c[t]--); const ok = SETS[s].every(t => c[t] >= 0) && go(left - 1, s); SETS[s].forEach(t => c[t]++);
      if (ok) return true;
    }
    return false;
  };
  return go((h.length - 2) / 3, 0);
}
const id = s => [...s].map(x => M.NAMES.indexOf(x));
const T = s => s.trim().split(/\s+/).flatMap(g => /[mps]$/.test(g) ? [...g.slice(0, -1)].map(d => 'mps'.indexOf(g.at(-1)) * 9 + +d - 1) : id(g));
assert.deepStrictEqual(M.waits(T('1112345678999m')), T('123456789m'), '九蓮寶燈聽九張');
assert.deepStrictEqual(M.waits(T('123m 456p 789s 東東東 45m 99p')), T('36m'));
assert.deepStrictEqual(M.waits(T('123m 456p 789s 東東東 46m 99p')), T('5m'));
assert.deepStrictEqual(M.waits(T('123m 456p 789s 東東東 55m 99p')), T('5m 9p'));
assert.deepStrictEqual(M.waits(T('123m 456p 789s 東東東 789m 中')), T('中'));
const dist = {};
for (let g = 0; g < 1500; g++) {
  const size = [7, 10, 16][g % 3], h = M.makeHand(size), c = Array(34).fill(0); h.forEach(t => c[t]++);
  assert.strictEqual(h.length, size); assert(Math.max(...c) <= 4);
  const w = M.waits(h), w2 = [...Array(34).keys()].filter(t => c[t] < 4 && win([...h, t]));
  assert.deepStrictEqual(w, w2); assert(w.length > 0);
  for (const t of w) { const s = M.solve([...h, t]); assert.deepStrictEqual(s.flat().sort((a, b) => a - b), [...h, t].sort((a, b) => a - b)); // 答案一定在可選的牌裡
    assert(t < 27 ? h.some(x => x < 27 && (x / 9 | 0) === (t / 9 | 0)) : h.includes(t)); }
  dist[w.length] = (dist[w.length] || 0) + 1;
}
assert.deepStrictEqual(M.makeHand(16, seeded('2027-1-1#2')), M.makeHand(16, seeded('2027-1-1#2')), '每日題目要固定');
for (let d = 0; d < 1000; d++) [7, 10, 16, 16, 16].forEach((n, i) => M.makeHand(n, seeded(`day${d}#${i}`)));
console.log('小遊戲測試全部通過；聽牌張數分布', JSON.stringify(dist));

// 飛鼠衝峽谷：飛向安全點的自動玩家完全不會撞；反應慢或不操作會輸
{
  const F = require('../games/glide/engine.js'), T0 = {}, seenEv = {};
  const play = (seed, limit, delay, wobble, smart) => {
    const rnd = seeded('g' + seed), s = F.createFlight(seed % F.SCENES.length); let hits = 0, seen = null, since = 0, ox = 0, oy = 0;
    while (!s.over && s.t < limit) {
      if (smart) {
        const w = s.rows.find(r => r.d + r.thick > s.dist);
        if (w !== seen) { seen = w; since = 0; ox = (rnd() - .5) * 2 * wobble; oy = (rnd() - .5) * 2 * wobble; }
        since += 1 / 120; if (w && since > delay) { s.tx = w.safe.x + ox; s.ty = w.safe.y + oy; }
        if (s.hawk && s.hawk.locked && s.hawk.t > s.hawk.warn + .2 && (!delay || rnd() < .02)) F.trick(s, 'roll');
        if (delay && s.energy > 95) F.trick(s, rnd() < .5 ? 'drill' : 'flip');
      }
      for (const e of F.fly(s, 1 / 120, rnd)) { if (e.e === 'hit' || e.e === 'claw') hits++; seenEv[e.e] = (seenEv[e.e] || 0) + 1; }
      assert(Number.isFinite(s.x + s.y + s.speed));
    }
    return { s, hits };
  };
  for (let g = 0; g < 84; g++) assert.strictEqual(play(g, 150, 0, 0, true).hits, 0, '關卡過不去');
  const med = a => a.sort((x, y) => x - y)[a.length >> 1];
  T0.idle = med(Array.from({ length: 60 }, (_, g) => play(g, 200, 0, 0, false).s.t));
  T0.casual = med(Array.from({ length: 60 }, (_, g) => play(g, 300, .25, 2.4, true).s.t));
  T0.good = med(Array.from({ length: 60 }, (_, g) => play(g, 300, .2, 1.7, true).s.t));
  const n = play(1, 60, .1, .8, true).s; assert(n.t > 59 && n.near > 5);
  console.log('飛鼠衝峽谷：84 局自動飛行零碰撞；存活秒數', JSON.stringify(T0), '60 秒擦身', n.near, '撞碎', n.smash);
  for (const k of ['near', 'smash', 'deflect', 'dodge', 'claw', 'updraft', 'fall', 'dive', 'over', 'scene']) assert(seenEv[k] > 0, k + ' 沒發生過');
  assert(T0.idle < 15 && T0.casual > 20 && T0.good > T0.casual);
  // 障礙種類：每座山至少 7 種，連續三排不重複，沒有排不出路的情況
  { const all = new Set(); for (let k = 0; k < F.SCENES.length; k++) { const s = F.createFlight(k), rnd = seeded('k' + k), seen = new Set(), list = []; s.nextHawk = 1e9; while (list.length < 300) { s.dist = k ? s.dist % 700 : s.dist % 700; F.fly(s, 1 / 60, rnd); s.grace = 9; s.hurt = false; for (const w of s.rows) if (!seen.has(w)) { seen.add(w); list.push(w.kind); all.add(w.kind); assert(w.shapes.every(o => Number.isFinite(F.gapTo(o, w.safe.x, w.safe.y)))); assert(Math.min(...w.shapes.map(o => F.gapTo(o, w.safe.x, w.safe.y))) > 1.3); } s.rows.length = 0; s.dist += 60; s.nextD = s.dist + 200; }
    list.forEach((q, i) => i > 1 && assert(q !== list[i - 1] && q !== list[i - 2])); assert(new Set(list).size >= 7); } console.log('障礙種類', all.size, [...all].join()); }
  // 每日挑戰：玩法不同的兩個人，看到的路線必須一樣
  const route = busy => { const s = F.createFlight(3), a = seeded('d'), b = seeded('z'), rows = [], zones = [], seen = new Set(); while (s.dist < 4000) { F.autopilot(s); s.grace = 9; s.hurt = false; if (busy) { s.energy = 100; F.trick(s, ['drill', 'flip', 'roll'][Math.floor(s.t) % 3]); } F.fly(s, busy ? 1 / 60 : 1 / 120, a, b); for (const w of s.rows) if (!seen.has(w)) { seen.add(w); rows.push([w.d, w.shapes]); } for (const z of s.zones) if (!seen.has(z)) { seen.add(z); zones.push([z.k, z.d, z.x]); } } return JSON.stringify([rows.filter(r => r[0] < 4000), zones.filter(r => r[1] < 4000)]); };
  assert(route(false).length > 2000 && route(false) === route(true), '每日挑戰路線不一致');
  // 新手教學：依序做完四個動作才結束，過程不會受傷
  const t = F.teach(F.createFlight(0)), order = []; let done = false; for (let i = 0; i < 120 * 40 && !done; i++) { const k = F.LESSONS[t.lesson]; if (k === 'steer') t.tx = Math.sin(t.t * 3) * 6; else F.trick(t, k); for (const e of F.fly(t, 1 / 120)) { assert(!['hit', 'claw', 'over'].includes(e.e)); if (e.e === 'smash') order.push('smash'); } const r = F.learn(t, 1 / 120); if (r) order.push(k); done = r === 'done'; }
  assert.strictEqual(order.join(), 'steer,roll,flip,smash,smash,drill'); console.log('新手教學最快', t.t.toFixed(1), '秒');
  { // 三種身法：做得到才給分，平飛不會誤觸發
    const run = (f, sec = 3) => { const q = F.createFlight(0), out = []; q.nextD = q.nextZone = q.nextHawk = 1e9; for (let i = 0; i < 120 * sec; i++) { f(q, i / 120); for (const e of F.fly(q, 1 / 120)) out.push(e.e); } return { q, out }; };
    assert.deepStrictEqual(run(() => {}).out.filter(e => /swoop|kick/.test(e)), []);
    assert.deepStrictEqual(run((q, t) => { q.tx = Math.sin(t * 2) * 5; q.ty = 7 + Math.sin(t * 1.5) * 2; }, 8).out.filter(e => /swoop|kick/.test(e)), []);
    assert.strictEqual(run((q, t) => { q.ty = t < .5 ? 12 : t < 1 ? 2 : 11; }).out.filter(e => e === 'swoop').length, 1);
    assert.strictEqual(run((q, t) => { q.tx = t < 1 ? 8 : -2; }).out.filter(e => e === 'kick').length, 1);
    const a = run(q => { q.hold = true; q.energy = Math.max(q.energy, 50); }).q, b = run(() => {}).q, c = run(q => { q.hold = true; }, 12).q; assert(F.bodyOf(a) < F.BODY - .2 && F.bodyOf(b) === F.BODY && a.speed > b.speed + 4); assert(c.fold < 1 && c.energy < 13, '能量用完要張開');
    const gap = hold => { const q = F.createFlight(0); q.nextD = q.nextZone = q.nextHawk = 1e9; q.hold = hold; q.rows.push({ d: 40, scene: 0, shapes: [{ k: 'slit', x: 0, w: .5, tilt: 0 }], safe: { x: 0, y: 7 }, thick: 3, min: 99, id: 1 }); let e = []; for (let i = 0; i < 200; i++) e = e.concat(F.fly(q, 1 / 120)); return e; };
    assert(gap(false).some(e => e.e === 'hit')); assert(gap(true).some(e => e.e === 'near' && e.slim) && !gap(true).some(e => e.e === 'hit'));
  }
  const lazy = F.teach(F.createFlight(0)); for (let i = 0; i < 120 * 60; i++) { F.fly(lazy, 1 / 120); assert.strictEqual(F.learn(lazy, 1 / 120), ''); } assert(!lazy.over && !lazy.hurt);
  assert.deepStrictEqual(['2027-01-05', '2027-03-01', '2027-05-31', '2027-06-01', '2027-09-09', '2027-12-01'].map(F.seasonOf), [3, 0, 0, 1, 2, 3]); assert.strictEqual(F.taiwanDay(Date.UTC(2026, 11, 27, 16)), '2026-12-28');
}
