// 推理遊戲測試：node scripts/test-mystery.js
// 對每一局，讓拿走紅包的人隨機亂說，確認仍只剩唯一答案。
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '../mystery/index.html'), 'utf8');
const m = { exports: {} };
new Function('module', html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1])(m);
const { KEYS, makeCase, clear } = m.exports;
const R = n => Math.floor(Math.random() * n);
let games = 0;
for (let n = 4; n <= 8; n++) for (let g = 0; g < 4000; g++, games++) {
  const c = makeCase(Array.from({ length: n }, (_, i) => 'P' + i));
  const scene = c.facts[c.culprit];
  const said = [];
  for (let i = 0; i < n; i++) {
    const lie = i === c.culprit;
    for (const k of KEYS) said.push({ by: i, who: i, k, v: lie ? R(3) : c.facts[i][k] });
    for (const s of c.saw[i]) {
      assert(s.who !== i);
      said.push(lie ? { by: i, who: R(n), k: KEYS[R(3)], v: R(3) } : { by: i, who: s.who, k: s.key, v: c.facts[s.who][s.key] });
    }
    assert.strictEqual(c.saw[i].length, 2);
  }
  // 假設 h 是拿走的人：其他人的話都當真，且 h 要符合三條線索，看有沒有矛盾
  const possible = [];
  for (let h = 0; h < n; h++) {
    const known = {}; KEYS.forEach(k => known[h + k] = scene[k]);
    if (said.filter(s => s.by !== h).every(s => (known[s.who + s.k] ??= s.v) === s.v)) possible.push(h);
  }
  assert.deepStrictEqual(possible, [c.culprit]);
  for (let i = 0; i < n; i++) if (i !== c.culprit) assert(clear(c, i));
}
console.log(`推理遊戲：${games} 局都只有唯一答案`);
