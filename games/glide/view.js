// 飛鼠衝峽谷的操作、聲音與流程。畫面在 world.js，規則在 engine.js。
(async () => {
const $ = id => document.getElementById(id), stage = document.querySelector('.stage'), cv = $('cv'), touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const snd = {
  on: store.get('glide-sound', true), c: null,
  init() {
    if (this.c || !this.on) return this.c && this.c.resume();
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = b;
      this.out = c.createGain(); this.out.gain.value = .7; const cp = c.createDynamicsCompressor(); this.out.connect(cp).connect(c.destination);
      const w = c.createBufferSource(); w.buffer = b; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = .6; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf).connect(this.wg).connect(this.out); w.start();
      this.mus = c.createGain(); this.mus.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.mus.connect(this.out); this.lp.connect(this.mus);
      this.beat = 0; this.next = c.currentTime + .1; setInterval(() => this.play(), 30);
    } catch (e) { this.on = false; }
  },
  osc(type, f, f2, t, len, vol, to) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len); },
  hiss(f, f2, t, len, vol, to, q = 1) { const c = this.c, s = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + len); },
  play() {
    if (!this.c || !live) return; if (this.next < this.c.currentTime) this.next = this.c.currentTime + .03;
    while (this.next < this.c.currentTime + .12) {
      const i = this.beat++ % 64, t = this.next, bar = i >> 4, root = [55, 43.65, 65.41, 49][bar], n = i % 16, hz = k => root * 2 ** (k / 12), hot = s.dash > 0 || s.streak > 2;
      if (n % 4 === 0) this.osc('sine', 150, 42, t, .22, .75, this.mus); if (n % 8 === 4) this.hiss(1900, 1300, t, .16, .5, this.mus);
      if (n % 2) this.hiss(8000, 8000, t, .04, .2, this.mus, 2); this.osc('sawtooth', hz(n % 8 === 6 ? 12 : n % 8 === 3 ? 7 : 0) * (n % 4 === 2 ? 2 : 1), hz(0), t, .13, .26, this.lp);
      if (hot || bar % 2) this.osc('square', hz([24, 31, 36, 27, 34, 39, 36, 31][n % 8]), hz([24, 31, 36, 27, 34, 39, 36, 31][n % 8]), t, .11, hot ? .075 : .04, this.mus);
      this.next += 60 / (138 + Math.min(24, s.t * .25)) / 4;
    }
  },
  tick() { if (!this.c) return; const t = this.c.currentTime, k = live ? s.speed / 90 : 0; this.wg.gain.setTargetAtTime(k * k * .34, t, .1); this.wf.frequency.setTargetAtTime(300 + k * 900, t, .1); this.mus.gain.setTargetAtTime(live ? .34 : 0, t, .15); this.lp.frequency.setTargetAtTime(s.focus > 0 ? 260 : s.dash > 0 ? 4200 : 500 + s.t * 12 + s.streak * 190, t, .1); },
  fx(k, v = 0) {
    if (!this.c || !this.on) return; const t = this.c.currentTime, o = this.out;
    if (k === 'roll') this.hiss(500, 2600, t, .4, .9, o, 1.2); if (k === 'deflect') { this.osc('square', 210, 90, t, .16, .3, o); this.hiss(2400, 500, t, .25, .9, o); }
    if (k === 'flip') { this.osc('sine', 900, 130, t, .7, .3, o); this.hiss(3000, 200, t, .9, .6, o, .6); } if (k === 'updraft') this.hiss(200, 1800, t, 1.1, .8, o, .7); if (k === 'fall') this.hiss(1800, 500, t, 1.1, 1.4, o, .3);
    if (k === 'hawk' || k === 'dive') for (let i = 0; i < (k === 'dive' ? 1 : 3); i++) this.osc('sawtooth', k === 'dive' ? 2900 : 2500, k === 'dive' ? 900 : 1900, t + i * .24, k === 'dive' ? .5 : .2, .1, o); if (k === 'dodge') [520, 780, 1170].forEach((f, i) => this.osc('triangle', f, f, t + i * .06, .22, .22, o));
    if (k === 'near') { this.hiss(700, 3600, t, .26, .85, o); const f = 520 * 2 ** (Math.min(9, v) / 12 * 2); this.osc('triangle', f, f * 1.5, t, .16, .22, o); }
    if (k === 'fruit') this.osc('sine', 1050, 1400, t, .07, .09, o); if (k === 'ready') [660, 880, 1320].forEach((f, i) => this.osc('triangle', f, f, t + i * .07, .16, .2, o));
    if (k === 'dash') { this.hiss(250, 5000, t, .8, 1, o, .5); this.osc('sawtooth', 70, 320, t, .5, .3, o); } if (k === 'smash') { this.hiss(900, 120, t, .35, 1.2, o, .5); this.osc('sine', 130, 35, t, .3, .8, o); }
    if (k === 'hit') { this.hiss(500, 80, t, .5, 1.5, o, .4); this.osc('sine', 100, 28, t, .5, 1, o); }
  }
};

// ---- 遊戲狀態 ----
const PLACE = [
  { h: '大理石峽谷', w: '熊鷹會正面俯衝，往旁邊閃開' },
  { h: '芒草與硫磺噴氣孔', w: '林鵰會橫掃過來，換個高度' },
  { h: '紅檜巨木與雲海', w: '褐林鴞會連續撲兩次' },
  { h: '海拔 3,952 公尺', w: '黃喉貂會從山壁撲來，左右閃開' }
];
let from = store.get('glide-from', 0); if (![0, 1, 2, 3].includes(from)) from = 0;
let s = createFlight(from), W = null, live = false, demo = true, paused = false, last = 0, acc = 0, slow = 0, dead = 0;
const buzz = v => { if (navigator.vibrate) try { navigator.vibrate(v); } catch (e) {} };
const pop = (t, big) => { const p = $('pop'); p.textContent = t; p.className = ''; void p.offsetWidth; p.className = big ? 'go2 big' : 'go2'; };
const shake = v => { W.S.shake = Math.max(W.S.shake, v); }, burst = row => { W.dropRow(row); row.gone = true; }; // 撞到就碎掉，鏡頭才不會卡在石頭裡
const hurtFlash = () => { $('flash').className = ''; void $('flash').offsetWidth; $('flash').className = 'on'; };
function events(ev) {
  for (const e of ev) {
    if (e.e === 'smash') { burst(e.row); W.shatter(s.x, s.y, -4, 60, 24); shake(.6); }
    if (e.e === 'hit') { burst(e.row); W.shatter(s.x, s.y, -3, 50, 16); shake(1); }
    if (e.e === 'deflect') { W.shatter(s.x, s.y, -2, 14, 14); shake(.45); }
    if (e.e === 'fall') { W.S.wet = 1; shake(.4); }
    if (demo) continue;
    if (e.e === 'scene') { place(); snd.fx('ready'); }
    if (e.e === 'near') { pop(`${e.close ? '超驚險' : '擦身'} +${e.add}${e.flair ? '　特技加倍' : ''}${s.streak > 1 ? `　連續 ${s.streak}` : ''}`, e.close); snd.fx('near', s.streak); if (e.close) { slow = .1; shake(.22); buzz(15); } }
    if (e.e === 'fruit') snd.fx('fruit');
    if (e.e === 'ready') { snd.fx('ready'); pop('可以鑽石頭了'); }
    if (e.e === 'smash') { snd.fx('smash'); pop('撞碎 +80'); buzz(30); }
    if (e.e === 'deflect') { snd.fx('deflect'); pop('翻滾彈開 +60'); buzz(25); }
    if (e.e === 'updraft') { snd.fx('updraft'); pop('上升氣流，能量增加'); }
    if (e.e === 'fall') { snd.fx('fall'); pop('穿過瀑布 +150', true); buzz(30); }
    if (e.e === 'hawk') { snd.fx('hawk'); $('warn').innerHTML = `${HUNTERS[s.hawk.kind].name}盯上你了<small>${PLACE[sceneAt(s, s.dist)].w.split('，').pop()}</small>`; $('warn').className = 'on'; buzz([30, 60, 30]); }
    if (e.e === 'dive') { snd.fx('dive'); $('warn').textContent = { black: '換高度！', marten: '左右閃！' }[s.hawk.kind] || '快閃開！'; $('warn').className = 'on now'; buzz(60); }
    if (e.e === 'dodge') { snd.fx('dodge'); if (e.last) pop(`躲過${HUNTERS[s.hawk.kind].name} +300`, true); else pop('還會再撲一次'); shake(.4); }
    if (e.e === 'hit' || e.e === 'claw') { snd.fx('hit'); slow = .3; shake(1); hurtFlash(); buzz([80, 40, 80]); if (!s.over) pop(e.e === 'claw' ? `被${HUNTERS[s.hawk.kind].name}抓傷，螺旋鑽可以恢復` : '受傷了，螺旋鑽可以恢復'); }
    if (e.e === 'over') { dead = 1.1; live = false; }
  }
}
const place = () => { const k = sceneAt(s, s.dist), p = $('place'); p.innerHTML = `<b>${SCENES[k].name}</b><span>${PLACE[k].h}</span>`; p.className = ''; void p.offsetWidth; p.className = 'on'; };
const NAME = { roll: '桶滾', flip: '後空翻', drill: '螺旋鑽' };
function doTrick(k) {
  if (!live || paused) return; const add = trick(s, k);
  if (!add) { const b = $(k); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
  const n = s.tricks.length; snd.fx(k === 'drill' ? 'dash' : k); pop(`${n > 1 ? s.tricks.map(q => NAME[q]).join('＋') : NAME[k]} +${add}`, n > 1); buzz(k === 'drill' ? 40 : 15); if (k === 'drill') shake(.5);
}
const text = (e, t) => { if (e.textContent !== t) e.textContent = t; }, FX = { pts: $('pts'), kmh: $('kmh'), bar: $('bar') };
function hud() {
  text(FX.pts, score(s).toLocaleString()); text(FX.kmh, String(Math.round(s.speed * (s.focus > 0 ? .45 : 1) * 3.6))); FX.bar.style.transform = `scaleX(${(s.energy / 100).toFixed(3)})`;
  for (const k in COST) { const b = $(k), can = canTrick(s, k), on = k === 'roll' ? s.roll > 0 : k === 'flip' ? s.focus > 0 : s.dash > 0; b.classList.toggle('can', can); b.classList.toggle('act', on); }
  $('roll').style.setProperty('--cd', s.rollCd > 0 ? (s.rollCd / 1.4).toFixed(2) : 0); stage.classList.toggle('hurt', s.hurt && !demo);
  const h = s.hawk; if ((!h || h.done) && $('warn').className) $('warn').className = '';
}
function step(raw) {
  slow = Math.max(0, slow - raw); const dt = raw * (slow > 0 && !calm ? .3 : 1) * (dead > 0 ? .35 : 1);
  if (dead > 0) { dead -= raw; s.speed += (14 - s.speed) * (1 - Math.exp(-2 * raw)); s.dist += s.speed * dt; if (dead <= 0) finish(); }
  else if (live || demo) { acc += dt; while (acc >= 1 / 120 && !s.over) { if (demo) autopilot(s); else if (keys.size) { s.tx += ((keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0)) * 19 / 120; s.ty += ((keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0)) * 17 / 120; } events(fly(s, 1 / 120)); acc -= 1 / 120; } }
  if (demo && s.dist > LEG * 4) reset(); snd.tick(); return dt;
}
function reset() { if (W) W.clear(); s = createFlight(from); acc = slow = dead = 0; $('warn').className = $('place').className = ''; }

// ---- 畫質：跑不動就先降解析度，再關陰影與毛髮層數 ----
const MODES = ['auto', 'fast', 'fine'], MODE = { auto: '自動', fast: '流暢優先', fine: '精緻優先' }; let mode = store.get('glide-quality', 'auto'); if (!MODES.includes(mode)) mode = 'auto';
const wanted = () => mode === 'fast' ? 0 : mode === 'fine' ? 2 : Math.min(store.get('glide-auto', 9), touch || (navigator.hardwareConcurrency || 4) < 4 ? 1 : 2);
let bad = 0, seen = 0, settle = 0;
function watch(ms) { // 每 40 格看一次平均；超過 21 毫秒（低於約 48 格／秒）就降一級
  if (mode === 'fine' || ms > 200) return; if (settle > 0) { settle--; return; } bad += ms; if (++seen < 40) return; const avg = bad / seen; bad = seen = 0; if (avg < 21) return; settle = 30;
  if (W.quality > 0 && avg > 27) { W.setQuality(W.quality - 1); store.set('glide-auto', W.quality); } else if (!W.scaleDown() && W.quality > 0) { W.setQuality(W.quality - 1); store.set('glide-auto', W.quality); }
}
let visible = true, hold = false;
function frame(t) {
  requestAnimationFrame(frame); const ms = t - last, raw = Math.min(.05, ms / 1000 || 0); last = t; if (hold || paused || document.hidden || !visible) return;
  watch(ms); W.draw(s, step(raw), raw, { dead, calm }); hud();
}
const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (!visible && live) pause(); }); io.observe(cv);

// ---- 操作 ----
const keys = new Set(), KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }, SKILL = { Space: 'drill', KeyQ: 'roll', KeyE: 'flip', Digit1: 'roll', Digit2: 'flip', Digit3: 'drill', ShiftLeft: 'roll' }; let grab = null, wheelAt = 0;
const aim = e => { const r = cv.getBoundingClientRect(), k = Math.min(r.width, r.height * 1.25); s.tx = clampTo(((e.clientX - r.left) - r.width / 2) / k * 2 * HALF * 1.15, -HALF, HALF); s.ty = 7 - ((e.clientY - r.top) / r.height - .5) * 15; };
cv.addEventListener('pointerdown', e => { e.preventDefault(); if (!live) return; if (e.pointerType === 'mouse') return doTrick(e.button === 2 ? 'roll' : e.button === 1 ? 'flip' : 'drill'); if (grab) return doTrick('roll'); cv.setPointerCapture(e.pointerId); grab = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
cv.addEventListener('pointermove', e => { if (!live || paused) return; if (e.pointerType === 'mouse') return aim(e); if (!grab || grab.id !== e.pointerId) return; const k = 23 / Math.min(W.size[0], 460); s.tx = clampTo(s.tx + (e.clientX - grab.x) * k, -HALF, HALF); s.ty = clampTo(s.ty - (e.clientY - grab.y) * k, LOW, TOPY); grab.x = e.clientX; grab.y = e.clientY; });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (grab && grab.id === e.pointerId) grab = null; });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { if (!live || paused) return; e.preventDefault(); if (e.timeStamp - wheelAt > 500) { wheelAt = e.timeStamp; doTrick('flip'); } }, { passive: false });
for (const k in COST) { $(k).addEventListener('pointerdown', e => { e.preventDefault(); doTrick(k); }); $(k).addEventListener('click', e => { if (e.detail === 0) doTrick(k); }); $(k).addEventListener('contextmenu', e => e.preventDefault()); }
$('hold').addEventListener('click', () => { if (live) pause(); });
addEventListener('keydown', e => {
  if (!live) return; if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); }
  if (SKILL[e.code] && !paused) { e.preventDefault(); if (!e.repeat) doTrick(SKILL[e.code]); }
  if (e.code === 'Escape' || e.code === 'KeyP') paused ? resume() : pause();
});
addEventListener('keyup', e => keys.delete(KEY[e.code])); addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden && live) pause(); });

// ---- 面板 ----
const best = () => store.get('glide-best', 0), opts = () => `<div class="opts"><button class="snd" data-do="sound">音樂與音效：${snd.on ? '開' : '關'}</button><button class="snd" data-do="quality">畫質：${MODE[mode]}</button></div>`;
const how = () => touch ? '<li><b>滑動</b>：控制方向</li><li>右下角三顆按鈕使出特技</li>' : '<li><b>移動滑鼠</b>：控制方向</li><li><b>右鍵</b>：桶滾，撞到只會彈開</li><li><b>滾輪</b>：後空翻，時間變慢</li><li><b>左鍵</b>：螺旋鑽，撞碎一切</li>';
const VIEW = {
  load: () => '<h1>飛鼠衝峽谷</h1><p id="load" role="status">正在載入峽谷</p><div class="bar"><i id="lb"></i></div>',
  fail: () => '<h2>這台裝置開不了</h2><p>這款遊戲需要瀏覽器的 3D 功能（WebGL 2）。請更新瀏覽器，或重新整理再試一次。</p><a class="go" href="../">玩其他小遊戲</a>',
  start: () => `<h1>飛鼠衝峽谷</h1><ul class="how">${how()}</ul>${best() ? `<p>你的紀錄：${best().toLocaleString()} 分</p>` : ''}<p class="pick" id="pk">從哪座山出發</p><div class="hills" role="group" aria-labelledby="pk">${SCENES.map((q, i) => `<button data-do="hill" data-i="${i}" aria-pressed="${i === from}">${q.name}</button>`).join('')}</div><button class="go" data-do="play">起飛</button>${opts()}`,
  pause: () => `<h2>暫停中</h2><button class="go" data-do="resume">繼續飛</button>${opts()}`,
  end: () => `<h2>${s.record ? '新紀錄' : '撞在' + SCENES[sceneAt(s, s.dist)].name}</h2><p class="n">${score(s).toLocaleString()}</p><p>飛了 ${Math.round(s.dist).toLocaleString()} 公尺，最高時速 ${Math.round(s.top * 3.6)} 公里。擦身 ${s.near} 次，躲過狩獵者 ${s.dodged} 次，撞碎 ${s.smash} 個障礙。</p>${s.record ? '' : `<p>你的紀錄：${best().toLocaleString()} 分</p>`}<button class="go" data-do="play">馬上再飛</button><button class="go alt" data-do="share">分享成績</button><p id="shared" role="status"></p>`
};
let now = ''; function panel(v = '') { now = v; $('over').hidden = !v; $('over').innerHTML = v ? `<div class="box">${VIEW[v]()}</div>` : ''; stage.classList.toggle('playing', !v); }
function finish() { const p = score(s); s.record = p > best(); if (s.record) store.set('glide-best', p); track('game_end', { game: 'glide', score: p }); panel('end'); const b = $('over').querySelector('button'); if (b) b.focus({ preventScroll: true }); }
function pause() { paused = true; keys.clear(); if (snd.c) snd.c.suspend(); panel('pause'); }
function resume() { paused = false; grab = null; if (snd.c) snd.c.resume(); panel(); }
$('over').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  ({ play() { snd.init(); reset(); demo = paused = false; live = true; grab = null; panel(); place(); b.blur(); track('game_start', { game: 'glide' }); }, resume,
    sound() { snd.on = !snd.on; store.set('glide-sound', snd.on); if (snd.on) snd.init(); if (snd.out) snd.out.gain.value = snd.on ? .7 : 0; if (paused && snd.c) snd.c.suspend(); panel(now); },
    quality() { mode = MODES[(MODES.indexOf(mode) + 1) % 3]; store.set('glide-quality', mode); if (mode === 'auto') store.set('glide-auto', 9); W.setQuality(wanted()); settle = 30; panel(now); if (paused) W.draw(s, 0, 0, { dead, calm }); },
    hill() { from = +b.dataset.i; store.set('glide-from', from); demo = true; reset(); panel('start'); $('over').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); },
    share: () => shareGame('/games/glide/', `我在「飛鼠衝峽谷」從${SCENES[s.start].name}飛到${SCENES[sceneAt(s, s.dist)].name}，飛了 ${Math.round(s.dist)} 公尺，拿到 ${score(s)} 分，最高時速 ${Math.round(s.top * 3.6)} 公里。`, $('shared')) })[b.dataset.do]();
});
panel('load');
try { W = await createWorld(cv, wanted(), k => { $('lb').style.transform = `scaleX(${k})`; }); W.warm(s); W.draw(s, 0, 0, { dead, calm }); } catch (e) { console.error(e); return panel('fail'); }
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); live = false; hold = true; panel('fail'); });
settle = 60; panel('start'); requestAnimationFrame(frame);
if (location.hostname === 'localhost') window.__glide = { W, hold(v) { hold = v; }, get s() { return s; }, get demo() { return demo; }, warp(d, k) { if (k !== undefined) from = k; reset(); s.leg = Math.floor(d / LEG); s.dist = d; s.nextD = d + 60; s.nextZone = d + 90; s.nextHawk = d + 900; s.t = d / 60; }, run(sec, dt = 1 / 30) { let r = 0; for (let i = 0; i < sec / dt; i++) r = step(dt); W.S.x = s.x * .76; W.S.y = s.y * .8 + 2.75; W.draw(s, dt, dt, { dead, calm }); W.draw(s, r, dt, { dead, calm }); hud(); } }; // 只供本機測試
})();
