// 飛鼠衝峽谷的規則（不含畫面，方便測試）。單位約等於公尺，玩家在 dist，往前飛。
const HALF = 8, LOW = 1.2, TOPY = 13, BODY = .62, NEAR = 2.2, SEE = 330;
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
function createFlight() {
  return { t: 0, dist: 0, speed: 40, x: 0, y: 7, vx: 0, vy: 0, tx: 0, ty: 7, energy: 40, dash: 0, grace: 0, hurt: false, streak: 0, streakT: 0, bonus: 0, near: 0, smash: 0, best: 0, top: 0, rows: [], fruit: [], nextD: 110, safe: { x: 0, y: 7 }, over: false };
}
const score = s => Math.floor(s.dist / 2) + s.bonus;
// 點 (x, y) 離障礙表面多遠，負的代表在裡面。ahead 是障礙還有多遠，落石用
function gapTo(o, x, y, ahead = 0) {
  switch (o.k) {
    case 'pillar': return Math.abs(x - o.x) - o.r;
    case 'log': return Math.abs(y - o.y) - o.r;
    case 'gate': return o.r - Math.hypot(x - o.x, y - o.y);
    case 'cliff': return o.side * (o.x - x);
    case 'rock': return Math.hypot(x - o.x, y - o.y - Math.max(0, ahead) * .16) - o.r;
  }
}
const THICK = { pillar: 1.5, log: .8, gate: 1.2, cliff: 3, rock: 1.4 };
const nearest = (row, x, y, ahead) => Math.min(...row.shapes.map(o => gapTo(o, x, y, ahead)));
function makeShapes(level, at, rnd) {
  const R = (a, b) => a + rnd() * (b - a), r = rnd(), out = [];
  const pillar = () => ({ k: 'pillar', x: R(-8, 8), r: R(1, 1.7) }), log = () => ({ k: 'log', y: R(2, 12), r: R(.6, .95) });
  if (r < .26) for (let i = 0; i < 2 + (level > .3) + (level > .7); i++) out.push(pillar());
  else if (r < .46) { out.push(log()); if (level > .2) out.push(log()); if (level > .8) out.push(log()); }
  else if (r < .63) out.push({ k: 'gate', x: at.x + R(-.6, .6), y: at.y + R(-.6, .6), r: R(3.6, 4.2) - level * .9 });
  else if (r < .77) { const side = rnd() < .5 ? -1 : 1; out.push({ k: 'cliff', side, x: at.x + side * R(1.9, 3.4) }); if (level > .5) out.push(log()); }
  else if (r < .9) for (let i = 0; i < 3 + level * 3; i++) out.push({ k: 'rock', x: R(-8, 8), y: R(2, 12), r: R(1.1, 2) });
  else { out.push(pillar(), log()); if (level > .4) out.push(pillar()); }
  return out;
}
function spawn(s, rnd) {
  const cruise = Math.min(92, 42 + s.t * .6), level = Math.min(1, s.nextD / 5000), T = Math.max(.68, 1.35 - s.nextD / 7000) + rnd() * .3;
  const from = s.safe, reach = 8.5 * T; let to, shapes, room, tries = 0;
  do { // 安全點一定飛得到，而且離石頭很近但有空隙；盡量讓「直直飛」會撞到
    to = { x: clampTo(from.x + (rnd() * 2 - 1) * reach, -6.6, 6.6), y: clampTo(from.y + (rnd() * 2 - 1) * reach * .8, 2.6, 11.4) };
    shapes = makeShapes(level, to, rnd); tries++;
    room = nearest({ shapes }, to.x, to.y);
  } while (room < 1.65 - level * .3 || (tries < 40 && (room > 2.5 || nearest({ shapes }, from.x, from.y) > .4)));
  const row = { d: s.nextD, shapes, safe: to, thick: Math.max(...shapes.map(o => THICK[o.k])), min: 99, id: Math.floor(rnd() * 1e9) };
  s.rows.push(row); s.safe = to;
  const len = cruise * T;
  if (rnd() < .75) for (let i = 1; i <= 5; i++) { const u = i / 6, k = u * u * (3 - 2 * u), d = s.nextD - (s.lastLen || 60) * (1 - u); s.fruit.push({ d, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }); }
  s.lastLen = len; s.nextD += len;
}
function fire(s) { // 衝刺：能量滿了才能用，順便治好傷
  if (s.energy < 100 || s.dash > 0 || s.over) return false;
  s.energy = 0; s.dash = 2.3; s.hurt = false; return true;
}
function fly(s, dt, rnd = Math.random) {
  const ev = []; s.t += dt;
  while (s.nextD < s.dist + SEE) spawn(s, rnd);
  const cruise = Math.min(92, 42 + s.t * .6), want = cruise + (s.dash > 0 ? 45 : 0);
  s.speed += (want - s.speed) * Math.min(1, dt * (s.dash > 0 ? 6 : 1.8)); s.top = Math.max(s.top, s.speed);
  s.tx = clampTo(s.tx, -HALF, HALF); s.ty = clampTo(s.ty, LOW, TOPY);
  s.vx = clampTo(s.vx + ((s.tx - s.x) * 210 - s.vx * 27) * dt, -34, 34); s.vy = clampTo(s.vy + ((s.ty - s.y) * 210 - s.vy * 27) * dt, -30, 30);
  s.x += s.vx * dt; s.y += s.vy * dt; s.dist += s.speed * dt;
  const was = s.dash; s.dash -= dt; if (was > 0 && s.dash <= 0) { s.grace = .8; ev.push({ e: 'calm' }); }
  s.grace -= dt; s.streakT -= dt; if (s.streakT <= 0 && s.streak) s.streak = 0;
  s.skim = Math.abs(s.x) > HALF - .7 || s.y < LOW + .5; if (s.skim && s.dash <= 0) s.energy += 9 * dt;
  for (const w of s.rows) {
    const ahead = w.d - s.dist; if (ahead > 4) break; if (w.done) continue;
    if (Math.abs(ahead) <= w.thick) {
      const g = Math.min(...w.shapes.map(o => Math.abs(ahead) <= THICK[o.k] ? gapTo(o, s.x, s.y, ahead) : 99)); w.min = Math.min(w.min, g);
      if (g < BODY && s.dash > 0) { w.done = w.smashed = true; s.smash++; s.bonus += 80; ev.push({ e: 'smash', row: w }); }
      else if (g < BODY && s.grace <= 0) {
        w.done = true; s.streak = 0; s.speed *= .5; ev.push({ e: 'hit', row: w });
        if (s.hurt) { s.over = true; ev.push({ e: 'over' }); return ev; }
        s.hurt = true; s.grace = 1.5;
      }
    } else if (ahead < 0) {
      w.done = true;
      if (w.min < NEAR && w.min >= BODY && s.dash <= 0) {
        const close = w.min < 1.3; s.streak = Math.min(9, s.streak + 1); s.streakT = 3.2; s.best = Math.max(s.best, s.streak); s.near++;
        const add = (close ? 100 : 50) * s.streak; s.bonus += add; s.energy += close ? 34 : 22; ev.push({ e: 'near', close, add });
      }
    }
  }
  s.fruit = s.fruit.filter(f => {
    if (Math.abs(f.d - s.dist) < 1.4 && Math.hypot(f.x - s.x, f.y - s.y) < (s.dash > 0 ? 4 : 1.7)) { s.bonus += 10; if (s.dash <= 0) s.energy += 2.5; ev.push({ e: 'fruit' }); return false; }
    return f.d > s.dist - 8;
  });
  if (s.energy >= 100) { if (!s.ready) ev.push({ e: 'ready' }); s.energy = 100; } s.ready = s.energy >= 100;
  if (s.rows.length && s.rows[0].d < s.dist - 14) s.rows.shift();
  return ev;
}
function autopilot(s) { // 示範飛行與測試共用：飛向下一個安全點
  const w = s.rows.find(r => r.d + r.thick > s.dist); if (w) { s.tx = w.safe.x; s.ty = w.safe.y; }
}
if (typeof module !== 'undefined') module.exports = { createFlight, fly, fire, score, autopilot, gapTo, HALF, LOW, TOPY };
