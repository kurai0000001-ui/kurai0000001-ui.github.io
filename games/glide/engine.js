// 飛鼠衝峽谷的規則（不含畫面，方便測試）。單位約等於公尺，玩家在 dist，往前飛。
const HALF = 8, LOW = 1.2, TOPY = 13, BODY = .62, NEAR = 2.2, SEE = 330;
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
// 一趟旅程：七座山輪流出現，從 start 開始。mix 是各種障礙出現的機會；hunter 有兩種時輪流出現
const LEG = 800, SCENES = [
  { id: 'taroko', name: '太魯閣', hunter: ['eagle'], mix: { pillar: 3, cliff: 4, gate: 3, slit: 3, bridge: 3, spikes: 2, rocks: 2, ring: 1, mixed: 2 }, fall: .6 },
  { id: 'yangming', name: '陽明山', hunter: ['black'], mix: { bamboo: 4, spikes: 3, rocks: 3, lean: 2, pillar: 2, log: 1, fell: 1, gate: 1, mixed: 2 }, fall: .15 },
  { id: 'alishan', name: '阿里山', hunter: ['owl'], mix: { pillar: 3, log: 2, tree: 4, fell: 3, swing: 2, ring: 2, lean: 2, mixed: 2 }, fall: .4 },
  { id: 'yushan', name: '玉山', hunter: ['marten'], mix: { rocks: 4, cliff: 3, spikes: 3, slit: 2, tree: 3, pillar: 2, gate: 2, mixed: 2 }, fall: .25 },
  { id: 'xueshan', name: '雪山', hunter: ['marten', 'owl'], mix: { tree: 4, fell: 3, log: 2, pillar: 3, spikes: 2, swing: 2, lean: 2, mixed: 2 }, fall: 0 },
  { id: 'dabajian', name: '大霸尖山', hunter: ['eagle', 'marten'], mix: { ring: 3, gate: 3, slit: 4, cliff: 3, pillar: 2, rocks: 3, spikes: 1, mixed: 2 }, fall: .3 },
  { id: 'hehuan', name: '合歡山', hunter: ['black', 'eagle'], mix: { tree: 3, rocks: 3, spikes: 2, lean: 3, gate: 2, pillar: 2, fell: 2, cliff: 1, mixed: 2 }, fall: 0 }
];
const legAt = (s, d) => Math.max(0, Math.floor(d / LEG)), sceneAt = (s, d) => (legAt(s, d) + s.start) % SCENES.length;
function createFlight(start = 0) {
  return { start, leg: 0, t: 0, dist: 0, speed: 40, x: 0, y: 7, vx: 0, vy: 0, tx: 0, ty: 7, energy: 50, dash: 0, roll: 0, rollCd: 0, rollDir: 1, focus: 0, tricks: [], trickT: 0, hawk: null, nextHawk: 480, dodged: 0, zones: [], nextZone: 420, grace: 0, hurt: false, streak: 0, streakT: 0, bonus: 0, near: 0, smash: 0, best: 0, top: 0, rows: [], fruit: [], nextD: 110, safe: { x: 0, y: 7 }, recent: [], fold: 0, hug: 0, kickCd: 0, swoopCd: 0, swoopT: 0, moves: 0, over: false };
}
const score = s => Math.floor(s.dist / 2) + s.bonus;
// 點 (x, y) 離障礙表面多遠，負的代表在裡面。ahead 是障礙還有多遠，會動的障礙用它決定位置，到面前時剛好是 0
const segGap = (x, y, x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, k = clampTo(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - x1 - dx * k, y - y1 - dy * k); };
const fellAt = (o, a) => clampTo(o.a + Math.max(0, a) * .016, o.a, 1.45), swingAt = (o, a) => o.x + o.sway * Math.sin(a * .05 + o.ph), rockAt = (o, a) => [o.x + Math.max(0, a) * (o.vx || 0), o.y + Math.max(0, a) * .16], deckAt = (o, x) => o.y + x * x * .014;
function gapTo(o, x, y, ahead = 0) {
  switch (o.k) {
    case 'pillar': return Math.abs(x - o.x) - o.r;
    case 'log': return Math.abs(y - o.y) - o.r;
    case 'gate': return o.r - Math.hypot(x - o.x, y - o.y);
    case 'cliff': return o.side * (o.x - x);
    case 'rock': { const q = rockAt(o, ahead); return Math.hypot(x - q[0], y - q[1]) - o.r; } // 落石，有的斜著飛
    case 'seg': return segGap(x, y, o.x1, o.y1, o.x2, o.y2) - o.r; // 斜倒的樹幹、樹枝
    case 'fell': { const a = fellAt(o, ahead); return segGap(x, y, o.side * 10, 0, o.side * (10 - Math.cos(a) * o.len), Math.sin(a) * o.len) - o.r; } // 正在倒下的樹
    case 'cone': return y < o.h ? Math.abs(x - o.x) - o.r * (1 - y / o.h) ** .7 : Math.hypot(x - o.x, y - o.h); // 石筍、冰錐
    case 'ring': return Math.abs(Math.hypot(x - o.x, y - o.y) - o.R) - o.r; // 岩環：穿過中間或從旁邊過
    case 'slit': return o.w - Math.abs(x - o.x - o.tilt * (y - 7)); // 一線天，有的歪一邊
    case 'swing': return Math.hypot(x - swingAt(o, ahead), y - o.y) - o.r; // 吊著擺盪的木頭
    case 'bridge': return Math.abs(y - deckAt(o, x) - .35) - .75; // 吊橋：從上面或下面過
  }
}
const THICK = { pillar: 1.5, log: .8, gate: 1.2, cliff: 3, rock: 1.4, seg: .8, fell: .9, cone: 1.5, ring: 1, slit: 3, swing: 1.1, bridge: .9 };
const nearest = (row, x, y, ahead) => Math.min(...row.shapes.map(o => gapTo(o, x, y, ahead)));
// 每種障礙的擺法。數量、位置、粗細、角度、前後錯開都隨機，level 越高越擠
const RECIPE = (level, at, rnd) => {
  const R = (a, b) => a + rnd() * (b - a), S = () => rnd() < .5 ? -1 : 1, N = (a, b) => Math.floor(R(a, b + .999)), many = (n, f) => Array.from({ length: n }, f), z = () => R(-3.5, 3.5);
  const pillar = () => ({ k: 'pillar', x: R(-8, 8), r: R(.75, 1.9), z: z() }), log = () => ({ k: 'log', y: R(2, 12), r: R(.5, 1.05), z: z() }), cone = () => ({ k: 'cone', x: R(-8, 8), h: R(5, 14), r: R(1.3, 2.6), z: z() }), lean = () => { const q = S(); return { k: 'seg', x1: q * R(-10, 4), y1: -1, x2: q * R(12, 14), y2: R(8, 20), r: R(.45, .95), z: z() }; }, rock = () => ({ k: 'rock', x: R(-8, 8), y: R(2, 12), r: R(.8, 2.1), vx: rnd() < .4 ? R(-.12, .12) : 0, z: z() });
  return {
    pillar: () => many(N(2, 2 + level * 2), pillar), log: () => many(N(1, 1 + level * 2), log), lean: () => many(N(1, 2 + level), lean), spikes: () => many(N(3, 4 + level * 2), cone), rocks: () => many(N(3, 4 + level * 3), rock),
    gate: () => [{ k: 'gate', x: at.x + R(-.6, .6), y: at.y + R(-.6, .6), r: R(3.6, 4.3) - level * .9 }],
    cliff: () => { const side = S(); return [{ k: 'cliff', side, x: at.x + side * R(1.9, 3.4) }, ...(rnd() < level ? [log()] : [])]; },
    slit: () => [{ k: 'slit', x: at.x + R(-.7, .7), w: R(2.7, 3.5) - level * .5, tilt: R(-.42, .42) }],
    ring: () => { const one = (x, y, Q, t, d) => [{ k: 'ring', x, y, R: Q, r: t, z: d }, { k: 'seg', x1: x, y1: -2, x2: x, y2: y - Q, r: t * 1.1, z: d, stem: 1 }]; return one(R(-4, 4), R(5.5, 9), R(3.1, 4.4), R(.55, .9), 0).concat(rnd() < .3 + level * .5 ? one(R(-7, 7), R(5, 10), R(2.9, 3.6), R(.5, .8), 4) : []); },
    swing: () => many(N(2, 3 + level), () => ({ k: 'swing', x: R(-6, 6), y: R(3, 11), r: R(.9, 1.5), sway: R(1.5, 4), ph: R(0, 6.28), z: z() })),
    bridge: () => [{ k: 'bridge', y: R(3, 10) }, ...(rnd() < level ? [pillar()] : [])],
    fell: () => { const side = S(); return [{ k: 'fell', side, a: R(.12, .75), len: R(13, 19), r: R(.7, 1.1), z: 0 }, ...(rnd() < .4 + level * .4 ? [{ k: 'fell', side: -side, a: R(.2, .9), len: R(10, 15), r: R(.55, .9), z: 4 }] : [])]; },
    tree: () => { const out = []; for (let i = 0; i < N(1, 2 + level * .6); i++) { const x = R(-7, 7), q = R(.6, 1.1), d = z(); out.push({ k: 'pillar', x, r: q, z: d, wood: 1 }); for (let j = 0, n = N(2, 4); j < n; j++) { const e = j % 2 ? 1 : -1, y = R(2.5, 11), l = R(2.5, 6); out.push({ k: 'seg', x1: x, y1: y, x2: x + e * l, y2: y + R(.3, 3), r: R(.22, .4), z: d, twig: 1 }); } } return out; },
    bamboo: () => { const g = at.x + R(-1.2, 1.2), w = R(2.1, 2.9) - level * .3, out = []; for (let x = -8.4; x < 8.6; x += R(.9, 1.9)) if (Math.abs(x - g) > w) out.push({ k: 'pillar', x, r: R(.13, .22), z: z() * .7, bamboo: 1 }); return out; },
    mixed: () => [[pillar, log], [cone, log], [lean, rock], [pillar, lean], [cone, rock, rock]][N(0, 4)].map(f => f()).concat(level > .4 ? [pillar()] : [])
  };
};
function pick(s, mix, rnd) { // 最近四排出現過的先不選，避免一直重複
  const list = Object.entries(mix).filter(q => !s.recent.includes(q[0])); let v = rnd() * list.reduce((a, q) => a + q[1], 0); for (const q of list) if ((v -= q[1]) < 0) return q[0]; return list[0][0];
}
const cruiseAt = d => Math.min(92, Math.sqrt(1764 + 1.2 * Math.max(0, d - SEE))); // 一般飛到這裡時的速度。只看距離，每日挑戰的路線才會人人相同
function spawn(s, rnd) {
  const edge = Math.round(s.nextD / LEG) * LEG; if (edge && Math.abs(s.nextD - edge) < 45) s.nextD = edge + 45; // 兩座山的交界是雲層，看不清楚，不放障礙
  const cruise = cruiseAt(s.nextD), level = Math.min(1, s.nextD / 5000), T = Math.max(.68, 1.35 - s.nextD / 7000) + rnd() * .3;
  const from = s.safe, reach = 8.5 * T; const mix = SCENES[sceneAt(s, s.nextD)].mix; let to, shapes, room, tries = 0, kind = pick(s, mix, rnd);
  do { // 安全點一定飛得到，而且離石頭很近但有空隙；盡量讓「直直飛」會撞到
    to = { x: clampTo(from.x + (rnd() * 2 - 1) * reach, -6.6, 6.6), y: clampTo(from.y + (rnd() * 2 - 1) * reach * .8, 2.6, 11.4) };
    if (tries % 25 === 24) kind = tries > 90 ? 'gate' : pick(s, mix, rnd); // 這種擺不出好路線就換一種
    shapes = RECIPE(level, to, rnd)[kind](); tries++;
    room = nearest({ shapes }, to.x, to.y);
  } while (room < 1.65 - level * .3 || (tries < 88 && (room > 2.5 || nearest({ shapes }, from.x, from.y) > .4)));
  s.recent = [kind, ...s.recent].slice(0, 4); const row = { d: s.nextD, kind, scene: sceneAt(s, s.nextD), shapes, safe: to, thick: Math.max(...shapes.map(o => THICK[o.k] + Math.abs(o.z || 0))), min: 99, id: Math.floor(rnd() * 1e9) };
  s.rows.push(row); s.safe = to;
  const len = cruise * T;
  if (rnd() < .75) for (let i = 1; i <= 5; i++) { const u = i / 6, k = u * u * (3 - 2 * u), d = s.nextD - (s.lastLen || 60) * (1 - u); s.fruit.push({ d, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }); }
  s.lastLen = len; s.nextD += len;
}
// 三種特技。桶滾免費但有冷卻，另外兩種要花能量
const COST = { roll: 0, flip: 40, drill: 80 }, HAWK_HIT = .5;
const canTrick = (s, k) => !s.over && s.energy >= COST[k] && s.dash <= 0 && (k === 'roll' ? s.rollCd <= 0 : s.focus <= 0);
function trick(s, k) { // 成功回傳得分，失敗回傳 0
  if (!canTrick(s, k)) return 0;
  s.energy -= COST[k];
  if (k === 'roll') { s.roll = .5; s.rollCd = 1.4; s.rollDir = s.tx < s.x ? -1 : 1; s.vx += s.rollDir * 15; } // 翻滾中撞到只會彈開
  if (k === 'flip') s.focus = 2.6; // 慢動作
  if (k === 'drill') { s.dash = 2.3; s.hurt = false; } // 撞碎一切，也治好傷
  if (s.trickT <= 0) s.tricks = []; // 6 秒內接不同特技，分數往上加
  if (!s.tricks.includes(k)) s.tricks.push(k);
  s.trickT = 6; const add = 40 * s.tricks.length ** 2; s.bonus += add; return add;
}
// 三種不用另外按鈕的身法。收翼：按住桶滾，身體變窄、變快，但轉彎變鈍、會耗能量；俯衝拉升：往下衝再拉起；蹬壁：貼著山壁再往反方向甩
const SLIM = .24, bodyOf = s => BODY - SLIM * s.fold;
function moves(s, dt, ev) {
  const want = s.hold && s.roll <= 0 && s.dash <= 0 && s.energy > 0 && !(s.spent && s.energy < 12); s.spent = s.hold && !want && s.energy < 12; s.fold = clampTo(s.fold + (want ? 7 : -7) * dt, 0, 1); if (want) s.energy = Math.max(0, s.energy - 11 * dt);
  s.kickCd -= dt; s.swoopCd -= dt; s.swoopT -= dt; s.hug -= dt; s.speed += clampTo(-s.vy, -14, 20) * .55 * dt; // 往下飛變快，往上飛變慢
  if (s.vy < -9) { if (!s.diving) { s.diving = true; s.diveY = s.y; } s.low = s.y; } else if (s.diving && s.vy > -2) { s.diving = false; if (s.diveY - s.low > 3.6) s.swoopT = .55; }
  if (s.swoopT > 0 && s.vy > 9 && s.swoopCd <= 0) { s.swoopT = 0; s.swoopCd = 2.2; gain(s, ev, 'swoop', 120, 10, 16); }
  if (Math.abs(s.x) > HALF - 1) { s.hug = .3; s.hugSide = Math.sign(s.x); }
  if (s.hug > 0 && s.kickCd <= 0 && -s.vx * s.hugSide > 13) { s.hug = 0; s.kickCd = 1.6; s.vx = clampTo(s.vx * 1.3, -34, 34); s.grace = Math.max(s.grace, .25); gain(s, ev, 'kick', 100, 10, 9); }
}
function gain(s, ev, e, add, energy, speed) { s.moves++; s.bonus += add; s.energy += energy; s.speed += speed; ev.push({ e, add }); }
function fly(s, dt, rnd = Math.random, rnd2 = rnd) { // rnd 排障礙，rnd2 排氣流與瀑布；每日挑戰各給一串固定亂數
  const ev = []; s.t += dt;
  while (s.nextD < s.dist + SEE) spawn(s, rnd);
  while (s.nextZone < s.dist + SEE) { // 上升氣流和瀑布
    const scene = sceneAt(s, s.nextZone), k = rnd2() < SCENES[scene].fall ? 'fall' : 'updraft'; s.zones.push({ k, scene, d: s.nextZone, len: k === 'fall' ? 2 : 34, x: k === 'fall' ? (rnd2() < .5 ? -1 : 1) * 4.8 : (rnd2() * 2 - 1) * 5, w: k === 'fall' ? 3.4 : 2.8 }); s.nextZone += 260 + rnd2() * 260;
  }
  s.roll -= dt; s.rollCd -= dt; s.trickT -= dt; s.focus -= dt; s.push = (s.push || 0) - dt;
  const cruise = Math.min(92, 42 + s.t * .6), want = cruise + (s.dash > 0 ? 45 : 0) + s.fold * 9, grip = 210 - 80 * s.fold; moves(s, dt, ev);
  s.speed += (want - s.speed) * Math.min(1, dt * (s.dash > 0 ? 6 : 1.8)); s.top = Math.max(s.top, s.speed);
  s.tx = clampTo(s.tx, -HALF, HALF); s.ty = clampTo(s.ty, LOW, TOPY);
  s.vx = clampTo(s.vx + ((s.tx - s.x) * grip - s.vx * 27) * dt, -34, 34); s.vy = clampTo(s.vy + ((s.ty - s.y) * grip - s.vy * 27) * dt, -30, 30);
  s.x += s.vx * dt; s.y += s.vy * dt; s.dist += s.speed * dt * (s.focus > 0 ? .45 : 1);
  if (legAt(s, s.dist) !== s.leg) { s.leg = legAt(s, s.dist); s.bonus += 200; s.energy += 20; ev.push({ e: 'scene' }); } // 飛進下一座山
  const was = s.dash; s.dash -= dt; if (was > 0 && s.dash <= 0) { s.grace = .8; ev.push({ e: 'calm' }); }
  if (s.push > 0) s.vy -= 95 * dt;
  s.lift = false;
  for (const z of s.zones) if (s.dist > z.d && s.dist < z.d + z.len && Math.abs(s.x - z.x) < z.w) {
    if (z.k === 'updraft') { s.lift = true; s.energy += 45 * dt; s.vy += 70 * dt; s.speed += 16 * dt; if (!z.used) { z.used = true; ev.push({ e: 'updraft' }); } }
    else if (!z.used) { z.used = true; s.push = .28; s.bonus += 150; s.energy += 15; ev.push({ e: 'fall' }); }
  }
  if (s.zones.length && s.zones[0].d + s.zones[0].len < s.dist - 14) s.zones.shift();
  hawkFly(s, dt, ev); if (s.over) return ev;
  s.grace -= dt; s.streakT -= dt * (s.focus > 0 ? .4 : 1); if (s.streakT <= 0 && s.streak) s.streak = 0;
  s.skim = Math.abs(s.x) > HALF - .7 || s.y < LOW + .5; if (s.skim && s.dash <= 0) s.energy += 9 * dt;
  const body = bodyOf(s);
  for (const w of s.rows) {
    const ahead = w.d - s.dist; if (ahead > 8) break; if (w.done) continue;
    if (Math.abs(ahead) <= w.thick) {
      let g = 99; for (const o of w.shapes) { const a = ahead + (o.z || 0); if (Math.abs(a) <= THICK[o.k]) g = Math.min(g, gapTo(o, s.x, s.y, a)); } w.min = Math.min(w.min, g); if (g < BODY && g >= body) w.slim = true;
      if (g < body && s.dash > 0) { w.done = w.smashed = true; s.smash++; s.bonus += 80; ev.push({ e: 'smash', row: w }); }
      else if (g < body && s.roll > 0) { w.done = true; s.grace = .5; s.roll = Math.max(s.roll, .3); s.speed *= .8; s.bonus += 60; ev.push({ e: 'deflect', row: w }); }
      else if (g < body && s.grace <= 0) {
        w.done = true; ev.push({ e: 'hit', row: w }); wound(s, ev); if (s.over) return ev;
      }
    } else if (ahead < 0) {
      w.done = true;
      if (w.min < NEAR && w.min >= (w.slim ? BODY - SLIM : BODY) && s.dash <= 0) {
        const close = w.min < 1.3; s.streak = Math.min(9, s.streak + 1); s.streakT = 3.2; s.best = Math.max(s.best, s.streak); s.near++;
        const flair = s.roll > 0 || s.focus > 0 || s.fold > .5, slim = !!w.slim, add = (close ? 100 : 50) * s.streak * (flair ? 2 : 1) + (slim ? 150 : 0); s.bonus += add; s.energy += close ? 34 : 22; ev.push({ e: 'near', close, add, flair, slim });
      }
    }
  }
  s.fruit = s.fruit.filter(f => {
    if (Math.abs(f.d - s.dist) < 1.4 && Math.hypot(f.x - s.x, f.y - s.y) < (s.dash > 0 ? 4 : 1.7)) { s.bonus += 10; if (s.dash <= 0) s.energy += 2.5; ev.push({ e: 'fruit' }); return false; }
    return f.d > s.dist - 8;
  });
  s.energy = Math.min(100, s.energy); if (s.energy >= COST.drill && !s.ready) ev.push({ e: 'ready' }); s.ready = s.energy >= COST.drill;
  if (s.rows.length && s.rows[0].d < s.dist - 14) s.rows.shift();
  return ev;
}
function wound(s, ev) { s.streak = 0; s.speed *= .5; if (s.hurt) { s.over = true; ev.push({ e: 'over' }); } else { s.hurt = true; s.grace = 1.5; } }
// 四種狩獵者都先盯上你，鎖定後出手；打法不同，躲法也不同。r 是出手範圍，again 是再補幾次
const HUNTERS = {
  eagle: { name: '熊鷹', warn: 2.2, again: 0, miss: (dx, dy) => Math.hypot(dx, dy) > 2.3 }, // 正面俯衝：往哪邊閃都行
  black: { name: '林鵰', warn: 2, again: 0, miss: (dx, dy) => Math.abs(dy) > 2.1 }, // 張開長翅膀橫掃：要換高度
  owl: { name: '褐林鴞', warn: 1.6, again: 1, miss: (dx, dy) => Math.hypot(dx, dy) > 2.1 }, // 安靜接近，連續撲兩次
  marten: { name: '黃喉貂', warn: 2, again: 0, miss: dx => Math.abs(dx) > 2.4 } // 從山壁跳出來：要左右閃
};
function hawkFly(s, dt, ev) {
  if (!s.hawk) { if (s.dist > s.nextHawk && s.dash <= 0) { const list = SCENES[sceneAt(s, s.dist)].hunter, kind = list[Math.floor(s.dist / 400) % list.length]; s.hawk = { kind, t: 0, x: s.x, y: s.y, side: s.x > 0 ? 1 : -1, left: HUNTERS[kind].again, warn: HUNTERS[kind].warn, locked: false }; ev.push({ e: 'hawk' }); } return; }
  const h = s.hawk, k = s.focus > 0 ? .45 : 1; h.t += dt * k;
  if (h.t < h.warn) { h.x += (s.x - h.x) * Math.min(1, dt * 7); h.y += (s.y - h.y) * Math.min(1, dt * 7); return; }
  if (!h.locked) { h.locked = true; ev.push({ e: 'dive' }); }
  if (h.t < h.warn + HAWK_HIT) return;
  if (!h.done) {
    h.done = true;
    if (HUNTERS[h.kind].miss(s.x - h.x, s.y - h.y) || s.roll > 0 || s.dash > 0) { const last = !h.left; if (last) s.dodged++; s.bonus += last ? 300 : 100; s.energy += last ? 25 : 10; ev.push({ e: 'dodge', last }); } else if (s.grace <= 0) { h.left = 0; ev.push({ e: 'claw' }); wound(s, ev); }
  }
  if (h.left && h.t > h.warn + HAWK_HIT + .5) { h.left--; h.t = h.warn - .85; h.locked = h.done = false; h.side = -h.side; } // 再撲一次
  else if (h.t > h.warn + HAWK_HIT + 1.4) { s.hawk = null; s.nextHawk = s.dist + 520 + (s.dist * 37 % 300); }
}
function autopilot(s) { // 示範飛行與測試共用：飛向下一個安全點
  const w = s.rows.find(r => r.d + r.thick > s.dist); if (w) { s.tx = w.safe.x; s.ty = w.safe.y; }
  if (s.hawk && s.hawk.locked && !s.hawk.done && s.hawk.t > s.hawk.warn + .2) trick(s, 'roll');
}
// 新手教學：天上沒有障礙，做完一個動作才換下一個；最後一步在面前放石頭讓玩家撞碎
const LESSONS = ['steer', 'roll', 'flip', 'drill'];
function teach(s) { s.lesson = 0; s.swing = 0; s.lessonT = 0; s.nextD = s.nextZone = s.nextHawk = 1e9; s.energy = 100; return s; }
function learn(s, dt) { // 回傳 'next' 或 'done'
  s.lessonT += dt; s.swing += Math.abs(s.vx) * dt; const k = LESSONS[s.lesson]; s.energy = Math.max(s.energy, COST[k] || 0);
  if (k === 'drill' && s.dash > 0 && !s.target) { s.target = true; [75, 115].forEach((a, i) => s.rows.push({ d: s.dist + a, scene: sceneAt(s, s.dist), shapes: [{ k: 'log', y: s.y, r: 1.2 }, { k: 'pillar', x: s.x, r: 1.6 }], safe: { x: 0, y: 7 }, thick: THICK.pillar, min: 99, id: i + 1 })); }
  const did = k === 'steer' ? s.swing > 14 && s.lessonT > 3 : k === 'roll' ? s.rollCd > 0 && s.roll <= 0 : k === 'flip' ? s.lit && s.focus <= 0 : s.target && s.dash <= 0;
  if (k === 'flip' && s.focus > 0) s.lit = true; if (!did) return '';
  s.lesson++; s.lessonT = 0; return s.lesson < LESSONS.length ? 'next' : 'done';
}
// 季節跟著台灣的月份走：3 到 5 月春、6 到 8 月夏、9 到 11 月秋、12 到 2 月冬
const SEASONS = ['春', '夏', '秋', '冬'], taiwanDay = (now = Date.now()) => new Date(now + 288e5).toISOString().slice(0, 10), seasonOf = day => Math.floor((+day.slice(5, 7) + 9) % 12 / 3);
// 飛鼠的解鎖條件：在圖鑑收集到幾種狩獵者
const SQUIRRELS = [{ id: 'white', name: '白面鼯鼠', need: 0 }, { id: 'red', name: '大赤鼯鼠', need: 2 }, { id: 'small', name: '小鼯鼠', need: 4 }];
if (typeof module !== 'undefined') module.exports = { bodyOf, BODY, createFlight, fly, trick, canTrick, COST, score, autopilot, LEG, SCENES, THICK, fellAt, swingAt, rockAt, deckAt, HUNTERS, SEASONS, SQUIRRELS, LESSONS, teach, learn, taiwanDay, seasonOf, sceneAt, gapTo, HALF, LOW, TOPY };
