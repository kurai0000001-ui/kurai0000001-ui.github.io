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
// 躲年獸：自動玩家要能一直過關（證明每個障礙都過得去），慢半拍的玩家會輸
const N = load('nian');
function run(seed, limit, late, slip) { // late：起跳時機誤差（秒），slip：忘記跳的機率
  const rnd = seeded('n' + seed), s = N.fresh(); let plan = new Map(), hits = 0;
  while (!s.over && s.t < limit) {
    if (!s.air) for (const o of s.obs) if (!o.high && o.x > N.PX) {
      if (!plan.has(o)) plan.set(o, rnd() < slip ? -9 : .31 + (rnd() - .5) * 2 * late);
      if ((o.x - N.PX) / s.speed <= plan.get(o)) { N.press(s); plan.set(o, -9); }
    }
    hits += N.step(s, 1 / 120, rnd).filter(e => e === 'hit').length;
  }
  return { s, hits };
}
for (let g = 0; g < 60; g++) assert.strictEqual(run(g, 150, .05, 0).hits, 0, '障礙過不去');
const mid = f => { const a = Array.from({ length: 60 }, (_, g) => N.metres(run(g, 400, .08, f).s)).sort((x, y) => x - y); return a[30]; };
const casual = mid(.12), good = mid(.05); assert(good > casual && casual > 100);
{ const s = N.fresh(); let e = []; while (!s.over) e.push(...N.step(s, 1 / 120)); assert.strictEqual(e.filter(x => x === 'hit').length - e.filter(x => x === 'bang').length <= 3, true); }

// 接湯圓：碗速 460 的自動玩家能全接，而且完全不碰壞東西
const Y = load('tangyuan'); let ideal = [];
for (let g = 0; g < 200; g++) {
  const rnd = seeded('t' + g), s = Y.fresh();
  while (!s.over) {
    const o = s.items.filter(i => !i.bad && i.y < Y.RIM).sort((a, b) => (Y.RIM - a.y) / a.v - (Y.RIM - b.y) / b.v)[0];
    if (o) s.x += Math.max(-460 / 120, Math.min(460 / 120, o.x - s.x));
    Y.step(s, 1 / 120, rnd);
  }
  assert.strictEqual(s.miss, 0); assert.strictEqual(s.bad, 0); assert.strictEqual(s.got, s.made); ideal.push(s.bowls);
}
assert(Math.min(...ideal) >= 9);
console.log(`躲年獸：一般玩家約 ${casual} 公尺，熟練約 ${good} 公尺；接湯圓滿分 ${Math.min(...ideal)} 碗以上`);
console.log('小遊戲測試全部通過；聽牌張數分布', JSON.stringify(dist));
