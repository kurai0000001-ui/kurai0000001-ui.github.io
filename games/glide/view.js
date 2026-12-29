// 飛鼠衝峽谷的操作、聲音與流程。畫面在 world.js，規則在 engine.js。
(async () => {
const $ = id => document.getElementById(id), stage = document.querySelector('.stage'), cv = $('cv'), touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
// 每座山的曲子：root 主音、scale 五聲音階、bass 四小節低音、tune 旋律（數字是音階第幾音，. 是休止）
// 旋律全部是新寫的，沒有取用任何部落歌謠；音色模仿鼻笛、口簧琴、木琴、弓琴、木杵和腳鈴
// drum：x 粗木杵 o 細木杵 s 腳鈴 w 木片；low 是口簧琴的節奏；tune 四句，一問一答
const SONG = [
  { bpm: 126, root: 55, scale: [0, 2, 5, 7, 9], bass: [0, 0, 5, 0], drum: 'x..o..x.o..ox.o.', low: 'x.xx..x.x.xx..x.', lead: 'wood', echo: 'nose', tune: ['5.7.8.7.5...7...', '8.8.a.8.7.5.....', '5.4.5.7.8...a...', 'a.8.7.8.5.......'], bed: { stream: .16 }, calls: ['bird', 'whistle', 'bird'] }, // 太魯閣：木琴與溪水
  { bpm: 118, root: 49, scale: [0, 2, 4, 7, 9], bass: [0, 5, 0, -3], drum: 'x...s.o.x..os.s.', low: 'x...x.x...x.x...', lead: 'nose', echo: 'bow', tune: ['7.....9.8.7.....', '5.....7.5.4.....', '7.....a.9.8.....', '7..5..4.5.......'], bed: { gust: .1, stream: .06 }, calls: ['vent', 'bird', 'insect'] }, // 陽明山：鼻笛與噴氣
  { bpm: 108, root: 46.25, scale: [0, 3, 5, 7, 10], bass: [0, 0, -2, 0], drum: 'x.......o...s...', low: 'x..x..x...x..x..', lead: 'nose', echo: 'bow', tune: ['5.......7...8...', '7.......5.......', '8.......a...9...', '7...8...5.......'], bed: { crick: .3 }, calls: ['owl', 'insect', 'frog', 'insect'] }, // 阿里山：夜裡的鼻笛與蟲鳴
  { bpm: 132, root: 41.2, scale: [0, 4, 7, 9, 12], bass: [0, 0, 0, 0], drum: 'x.o.x.o.xoo.x.o.', low: 'x.x.x.x.x.x.x.xx', lead: 'bow', echo: 'nose', tune: ['5.6.7.6.5.6.7.8.', '7...6...5.......', '7.8.9.8.7.8.6.7.', '8...7...5.......'], bed: { gust: .22 }, calls: ['whistle', 'bird'] }, // 玉山：弓琴與連綿的木杵
  { bpm: 120, root: 51.91, scale: [0, 3, 5, 7, 10], bass: [0, -2, 0, 3], drum: 'x..s..s.o..s..s.', low: 'xx.xx.x.xx.xx.x.', lead: 'harp', echo: 'nose', tune: ['5.55.7.5.8.7.5..', '7.77.8.7.5......', '8.88.a.8.7.8.7..', '5.7.5.4.5.......'], bed: { gust: .28 }, calls: ['whistle'] }, // 雪山：口簧琴與腳鈴
  { bpm: 142, root: 43.65, scale: [0, 2, 5, 7, 9], bass: [0, 5, 0, 7], drum: 'xsosxsosxsooxsos', low: 'x.xxx.xxx.xxx.xx', lead: 'harp', echo: 'wood', tune: ['5.7.5.8.7.5.7...', '8.a.8.7.8.......', '5.7.5.8.a.8.7...', '8.7.5.4.5.......'], bed: { gust: .2 }, calls: ['bird'] }, // 大霸尖山：步伐般的腳鈴
  { bpm: 128, root: 58.27, scale: [0, 2, 5, 7, 9], bass: [0, 7, 5, 0], drum: 'x.wox.w.o.wox.w.', low: 'x..x..x.x..x..x.', lead: 'wood', echo: 'bow', tune: ['8.7.5.7.8.a.8...', '7.5.7.8.7.......', 'a.8.7.8.a.c.a...', '8.7.8.7.5.......'], bed: { gust: .1, crick: .05 }, calls: ['bird', 'bird', 'whistle'] } // 合歡山：輕快的木琴與鳥叫
];
const vol = k => { const v = store.get(k, store.get('glide-sound', true) ? 2 : 0); return [0, 1, 2, 3].includes(v) ? v : 2; }, VOL = ['關', '小', '中', '大'], GAIN = [0, .5, 1, 1.5];
const SMUS = 1.9, SFX = .3, SAMB = .16; // 用離線算出的音量調過：音樂最明顯，動作音效其次，風聲和環境聲墊底
const snd = {
  lv: { m: vol('glide-music'), f: vol('glide-fx') }, c: null, get on() { return this.lv.m + this.lv.f > 0; },
  init() {
    if (this.c || !this.on) return this.c && this.c.resume();
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = b;
      const cp = c.createDynamicsCompressor(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12; lim.connect(c.destination); cp.connect(lim); for (const k of ['out', 'amb', 'song']) { this[k] = c.createGain(); this[k].connect(k === 'song' ? lim : cp); } this.level(); // 音樂另外走，才不會被音效壓下去
      const w = c.createBufferSource(); w.buffer = b; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = .6; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf).connect(this.wg).connect(this.amb); w.start();
      this.mus = c.createGain(); this.mus.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.mus.connect(this.song); this.lp.connect(this.mus);
      this.bed(); this.beat = 0; this.next = c.currentTime + .1; setInterval(() => this.play(), 30);
    } catch (e) { this.lv.m = this.lv.f = 0; }
  },
  level() { if (!this.song) return; const { m, f } = this.lv; this.song.gain.value = GAIN[m] * SMUS; this.out.gain.value = GAIN[f] * SFX; this.amb.gain.value = GAIN[f] * SAMB; },
  osc(type, f, f2, t, len, vol, to) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len); },
  hiss(f, f2, t, len, vol, to, q = 1) { const c = this.c, s = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + len); },
  // 會慢慢吹起來的長音：a 起音、滑音進入、微微抖動
  blow(type, f, t, len, vol, to, a = .07) { const c = this.c, o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), d = c.createGain(); o.type = type; o.frequency.setValueAtTime(f * .955, t); o.frequency.exponentialRampToValueAtTime(f, t + a * 1.3); l.frequency.value = 5.1; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(f * .009, t + len * .6); l.connect(d).connect(o.frequency); g.gain.setValueAtTime(.0008, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + len * .55); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(to); o.start(t); l.start(t); o.stop(t + len); l.stop(t + len); },
  // 口簧琴：簧片的低音固定不變，靠嘴形突顯不同的泛音來唱出旋律
  twang(f0, f, t, len, vol) { const c = this.c, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f0; b.type = 'bandpass'; b.Q.value = 9; b.frequency.setValueAtTime(f * .7, t); b.frequency.exponentialRampToValueAtTime(f, t + len * .3); b.frequency.exponentialRampToValueAtTime(f * .8, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(b).connect(g).connect(this.mus); o.start(t); o.stop(t + len); },
  voice(kind, f, t, len, vol, root) {
    const m = this.mus;
    if (kind === 'nose') { this.blow('sine', f, t, len, vol * 1.5, m); this.blow('triangle', f * 2, t, len, vol * .16, m); this.hiss(f * 2, f * 2, t, len * .8, vol * .7, m, 6); }
    if (kind === 'wood') { this.osc('sine', f, f, t, .34, vol * 2, m); this.osc('sine', f * 3.93, f * 3.9, t, .07, vol * .8, m); this.hiss(2400, 1700, t, .025, vol * 2, m, 1); }
    if (kind === 'bow') { this.osc('triangle', f / 2, f / 2 * .997, t, len, vol * 1.9, m); this.osc('sawtooth', f, f, t, len * .5, vol * .4, this.lp); this.osc('sine', f * 1.5, f * 1.5, t, len * .7, vol * .35, m); }
    if (kind === 'harp') { this.twang(root * 2, f, t, .24, vol * 11); this.osc('sine', f, f, t, .2, vol * .5, m); }
  },
  beatOn(k, root, t, hot) {
    const m = this.mus;
    if (k === 'x') { this.osc('sine', root * 2.04, root * 1.9, t, .3, .62, m); this.osc('sine', root * 5.4, root * 5.2, t, .07, .2, m); this.hiss(700, 420, t, .05, .5, m, 1); if (hot) this.osc('sine', 130, 44, t, .24, .6, m); }
    if (k === 'o') { this.osc('sine', root * 4, root * 3.9, t, .2, .4, m); this.osc('sine', root * 10.6, root * 10.4, t, .05, .14, m); this.hiss(1100, 700, t, .035, .4, m, 1); }
    if (k === 's') { [3130, 4270, 5810].forEach((f, i) => this.osc('sine', f, f, t + i * .009, .13, .045, m)); this.hiss(7200, 6200, t, .09, .22, m, 2); }
    if (k === 'w') { this.osc('triangle', 940, 880, t, .05, .26, m); this.hiss(2600, 2000, t, .02, .4, m, 2); }
  },
  play() {
    if (!this.c || !live) return; if (this.next < this.c.currentTime) this.next = this.c.currentTime + .03;
    while (this.next < this.c.currentTime + .12) {
      const q = SONG[sceneAt(s, s.dist)], i = this.beat++ % 64, t = this.next, bar = i >> 4, n = i % 16, root = q.root * 2 ** (q.bass[bar] / 12), hot = s.dash > 0 || s.streak > 2, hz = d => q.root * 2 ** ((q.scale[(d % 5 + 5) % 5] + Math.floor(d / 5) * 12) / 12) * 4, len = 60 / q.bpm;
      this.beatOn(q.drum[n], root, t, hot); if (q.low[n] === 'x') this.twang(root * 2, root * [6, 8, 10, 8][(n >> 2) + bar & 3], t, .19, n % 4 ? .5 : .85);
      const phrase = Math.floor((this.beat - 1) / 64) % 2, d = parseInt(q.tune[bar][n], 36); if (!isNaN(d)) { let k = n + 1; while (k < 16 && q.tune[bar][k] === '.') k++; this.voice(bar % 2 && phrase ? q.echo : q.lead, hz(d), t, Math.min(1.5, (k - n) * len / 4 * 1.05), .085, root); }
      if (hot && n % 2 === 0) this.voice('wood', hz(5 + [0, 2, 4, 3, 5, 4, 2, 1][n / 2]), t, .12, .05, root); if (s.t > 25 && n % 4 === 2) this.beatOn('s', root, t);
      this.next += 60 / (q.bpm + Math.min(20, s.t * .2)) / 4;
    }
    this.around();
  },
  // 環境聲：溪水和山風是連續的，蟲鳴、鳥叫、蛙鳴、噴氣隔一陣子響一次
  bed() { const c = this.c; this.beds = {}; for (const [k, f, q] of [['stream', 1500, .5], ['gust', 380, 1.2], ['crick', 4700, 14]]) { const w = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); w.buffer = this.noise; w.loop = true; w.playbackRate.value = k === 'gust' ? .5 : 1; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; w.connect(b).connect(g).connect(this.amb); w.start(0, Math.random()); this.beds[k] = g; } this.call = 0; },
  around() {
    const t = this.c.currentTime, q = SONG[sceneAt(s, s.dist)]; if (t < this.call) return; this.call = t + 1.1 + Math.random() * 1.8; const k = q.calls[Math.floor(Math.random() * q.calls.length)], o = this.amb, v = .16;
    if (k === 'bird') { const f = 2600 + Math.random() * 900, m = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < m; i++) this.osc('sine', f * (1 + i * .09), f * (i % 2 ? 1.25 : .86), t + i * .16, .13, v, o); }
    if (k === 'whistle') [2100, 2650, 1900].forEach((f, i) => this.osc('sine', f, f * (i === 2 ? .8 : 1.04), t + i * .22, i === 2 ? .4 : .18, v, o)); // 三音節的山鳥
    if (k === 'insect') for (let i = 0; i < 12; i++) this.osc('sine', 4300, 4250, t + i * .045, .03, v * .7, o);
    if (k === 'owl') [0, .42].forEach((a, i) => this.osc('sine', i ? 330 : 370, i ? 290 : 350, t + a, i ? .6 : .26, v * 2, o));
    if (k === 'frog') for (let i = 0; i < 4; i++) this.osc('triangle', 980, 760, t + i * .1, .07, v, o);
    if (k === 'vent') this.hiss(3200, 2200, t, 1.4, .16, o, .6);
  },
  tick() { if (!this.c) return; const t = this.c.currentTime, k = live ? s.speed / 90 : 0; this.wg.gain.setTargetAtTime(k * k * .34, t, .1); this.wf.frequency.setTargetAtTime(300 + k * 900, t, .1); this.mus.gain.setTargetAtTime(live ? .34 : 0, t, .15); this.lp.frequency.setTargetAtTime(s.focus > 0 ? 260 : s.dash > 0 ? 4200 : 500 + s.t * 12 + s.streak * 190, t, .1); const b = live ? SONG[sceneAt(s, s.dist)].bed : {}; for (const k in this.beds) this.beds[k].gain.setTargetAtTime(b[k] || 0, t, .8); },
  fx(k, v = 0) {
    if (!this.c || !this.on) return; const t = this.c.currentTime, o = this.out;
    if (k === 'roll') this.hiss(500, 2600, t, .4, .9, o, 1.2); if (k === 'deflect') { this.osc('square', 210, 90, t, .16, .3, o); this.hiss(2400, 500, t, .25, .9, o); }
    if (k === 'flip') { this.osc('sine', 900, 130, t, .7, .3, o); this.hiss(3000, 200, t, .9, .6, o, .6); } if (k === 'updraft') this.hiss(200, 1800, t, 1.1, .8, o, .7); if (k === 'fall') this.hiss(1800, 500, t, 1.1, 1.4, o, .3);
    if (k === 'hawk' || k === 'dive') for (let i = 0; i < (k === 'dive' ? 1 : 3); i++) this.osc('sawtooth', k === 'dive' ? 2900 : 2500, k === 'dive' ? 900 : 1900, t + i * .24, k === 'dive' ? .5 : .2, .3, o); if (k === 'dodge') [520, 780, 1170].forEach((f, i) => this.osc('triangle', f, f, t + i * .06, .22, .22, o));
    if (k === 'near') { this.hiss(700, 3600, t, .26, .85, o); const f = 520 * 2 ** (Math.min(9, v) / 12 * 2); this.osc('triangle', f, f * 1.5, t, .16, .22, o); }
    if (k === 'fruit') this.osc('sine', 1050, 1400, t, .07, .09, o); if (k === 'ready') [660, 880, 1320].forEach((f, i) => this.osc('triangle', f, f, t + i * .07, .16, .2, o));
    if (k === 'dash') { this.hiss(250, 5000, t, .8, 1, o, .5); this.osc('sawtooth', 70, 320, t, .5, .3, o); } if (k === 'smash') { this.hiss(900, 120, t, .35, 1.2, o, .5); this.osc('sine', 130, 35, t, .3, .8, o); }
    if (k === 'swoop') { this.hiss(400, 3200, t, .55, .9, o, .8); this.osc('triangle', 330, 990, t, .4, .16, o); } if (k === 'kick') { this.osc('sine', 170, 60, t, .14, .8, o); this.hiss(900, 2800, t, .3, .7, o, 1); } if (k === 'fold') this.hiss(1600, 500, t, .22, .5, o, 1.4);
    if (k === 'hit') { this.hiss(500, 80, t, .5, 1.5, o, .4); this.osc('sine', 100, 28, t, .5, 1, o); }
  }
};

// ---- 遊戲狀態 ----
const PLACE = [
  { h: '大理石峽谷' },
  { h: '芒草與硫磺噴氣孔' },
  { h: '紅檜巨木與雲海' },
  { h: '海拔 3,952 公尺' },
  { h: '冷杉黑森林' }, { h: '世紀奇峰' }, { h: '箭竹草原' }
], DODGE = { eagle: '往旁邊閃開', black: '換個高度', owl: '會連續撲兩次', marten: '左右閃開' }, SEASON_H = { '0-2': '櫻花盛開', '0-6': '高山杜鵑盛開', '1-2': '螢火蟲之夜', '2-1': '芒花盛開', '3-3': '雪季', '3-4': '雪季', '3-5': '雪季', '3-6': '雪季' };
let from = store.get('glide-from', 0); if (!SCENES[from]) from = 0;
// 圖鑑：每種狩獵者躲過幾次；飛鼠依收集種數解鎖
const dex = store.get('glide-dex', {}), found = () => Object.keys(HUNTERS).filter(k => dex[k] > 0).length, open = i => found() >= SQUIRRELS[i].need; let mine = store.get('glide-mine', 0); if (!SQUIRRELS[mine] || !open(mine)) mine = 0;
let picked = store.get('glide-season', -1), daily = null, lesson = false, rA, rB, gained = [], lastMode = 'play'; if (![0, 1, 2, 3].includes(picked)) picked = -1;
const season = () => daily || picked < 0 ? seasonOf(daily || taiwanDay()) : picked, dayStart = day => Math.floor(seeded('山' + day)() * SCENES.length), dayText = day => `${+day.slice(5, 7)}/${+day.slice(8)}`, dayBest = day => { const v = store.get('glide-daily', {}); return v.day === day ? v.best : 0; };
let s = createFlight(from), W = null, live = false, demo = true, paused = false, last = 0, even = 1 / 60, slow = 0, dead = 0;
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
    if (e.e === 'near') { pop(`${e.close ? '超驚險' : '擦身'} +${e.add}${e.slim ? '　收翼穿縫' : e.flair ? '　特技加倍' : ''}${s.streak > 1 ? `　連續 ${s.streak}` : ''}`, e.close); snd.fx('near', s.streak); if (e.close) { slow = .1; shake(.22); buzz(15); } }
    if (e.e === 'swoop' || e.e === 'kick') { snd.fx(e.e); pop(`${e.e === 'swoop' ? '俯衝拉升' : '蹬壁'} +${e.add}`); buzz(20); if (e.e === 'kick') { W.kick(); shake(.25); for (let i = 0; i < 8; i++) W.puff(s.hugSide * 8.6, s.y + Math.random() * 1.6 - .8, -.5, -s.hugSide * 4 * Math.random(), Math.random() * 3 - 1, -6, .8 + Math.random(), .5, .6, '#c9c2b4'); } did(e.e); }
    if (e.e === 'fruit') snd.fx('fruit');
    if (e.e === 'ready' && !lesson) { snd.fx('ready'); if (ev.length < 2) pop('可以鑽石頭了'); }
    if (e.e === 'smash') { snd.fx('smash'); pop('撞碎 +80'); buzz(30); }
    if (e.e === 'deflect') { snd.fx('deflect'); pop('翻滾彈開 +60'); buzz(25); }
    if (e.e === 'updraft') { snd.fx('updraft'); pop('上升氣流，能量增加'); }
    if (e.e === 'fall') { snd.fx('fall'); pop('穿過瀑布 +150', true); buzz(30); }
    if (e.e === 'hawk') { snd.fx('hawk'); $('warn').innerHTML = `${HUNTERS[s.hawk.kind].name}盯上你了<small>${DODGE[s.hawk.kind]}</small>`; $('warn').className = 'on'; buzz([30, 60, 30]); }
    if (e.e === 'dive') { snd.fx('dive'); $('warn').textContent = { black: '換高度！', marten: '左右閃！' }[s.hawk.kind] || '快閃開！'; $('warn').className = 'on now'; buzz(60); }
    if (e.e === 'dodge') { snd.fx('dodge'); if (e.last) { const k = s.hawk.kind, a = found(); dex[k] = (dex[k] || 0) + 1; store.set('glide-dex', dex); const b = found(), sq = SQUIRRELS.find(q => q.need > a && q.need <= b); if (sq) { gained.push(sq); pop(`解鎖${sq.name}`, true); snd.fx('ready'); } else pop(b > a ? `圖鑑新增：${HUNTERS[k].name}` : `躲過${HUNTERS[k].name} +300`, true); } else pop('還會再撲一次'); shake(.4); }
    if (e.e === 'hit' || e.e === 'claw') { snd.fx('hit'); slow = .3; shake(1); hurtFlash(); buzz([80, 40, 80]); if (!s.over) pop(e.e === 'claw' ? `被${HUNTERS[s.hawk.kind].name}抓傷，螺旋鑽可以恢復` : '受傷了，螺旋鑽可以恢復'); }
    if (e.e === 'over') { dead = 1.1; live = false; }
  }
}
const place = () => { const k = sceneAt(s, s.dist), p = $('place'); p.innerHTML = `<b>${SCENES[k].name}</b><span>${SEASON_H[season() + '-' + k] || PLACE[k].h}</span>`; p.className = ''; void p.offsetWidth; p.className = 'on'; };
const NAME = { roll: '桶滾', flip: '後空翻', drill: '螺旋鑽' };
// 新招提示：還沒做過的招，飛行途中找空檔提醒一次
const TIPS = [['swoop', () => '快速往下衝，再馬上拉起', '俯衝拉升：加速、加分'], ['fold', () => touch ? '按住「桶滾」不放' : '按住滑鼠右鍵不放', '收翼：身體變窄，鑽得過小縫'], ['kick', () => '貼到山壁，再快速甩向另一邊', '蹬壁：彈開加速、加分']], done = store.get('glide-moves', {}); let tipAt = 0, tipT = 0;
const did = k => { if (!done[k]) { done[k] = 1; store.set('glide-moves', done); } if ($('tip').dataset.k === k) tipT = 0; };
function tips(raw) {
  const e = $('tip'); if (tipT > 0) { tipT -= raw; if (tipT <= 0 || !live || (s.hawk && !s.hawk.done)) { tipT = 0; e.hidden = true; } return; } if (!e.hidden) e.hidden = true; if (!live || lesson || s.hawk || s.dist < tipAt) return;
  const q = TIPS.find(q => !done[q[0]] && !(s.told || (s.told = {}))[q[0]]); if (!q || s.dist % LEG < 170 || s.dist % LEG > 620) return; s.told[q[0]] = 1; tipAt = s.dist + 240; tipT = 4.5; e.dataset.k = q[0]; e.innerHTML = `<b>${q[1]()}</b><small>${q[2]}</small>`; e.hidden = false;
}
const holdRoll = v => { s.hold = v && live && !paused; s.byMouse = false; };
function doTrick(k) {
  if (!live || paused) return; if (k === 'roll' && s.hold && !canTrick(s, k)) return; const add = trick(s, k);
  if (!add) { const b = $(k); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
  const n = s.tricks.length; snd.fx(k === 'drill' ? 'dash' : k); pop(`${n > 1 ? s.tricks.map(q => NAME[q]).join('＋') : NAME[k]} +${add}`, n > 1); buzz(k === 'drill' ? 40 : 15); if (k === 'drill') shake(.5);
}
const text = (e, t) => { if (e.textContent !== t) e.textContent = t; }, FX = { pts: $('pts'), kmh: $('kmh'), bar: $('bar') };
function hud() {
  if (s.fold > .6 && live) { if (!s.furl) { s.furl = true; snd.fx('fold'); did('fold'); } } else if (s.fold < .2) s.furl = false;
  text(FX.pts, score(s).toLocaleString()); text(FX.kmh, String(Math.round(s.speed * (s.focus > 0 ? .45 : 1) * 3.6))); FX.bar.style.transform = `scaleX(${(s.energy / 100).toFixed(3)})`;
  for (const k in COST) { const b = $(k), can = canTrick(s, k), on = k === 'roll' ? s.roll > 0 || s.fold > .3 : k === 'flip' ? s.focus > 0 : s.dash > 0; b.classList.toggle('can', can); b.classList.toggle('act', on); }
  $('roll').style.setProperty('--cd', s.rollCd > 0 ? (s.rollCd / 1.4).toFixed(2) : 0); stage.classList.toggle('hurt', s.hurt && !demo);
  const h = s.hawk; if ((!h || h.done) && $('warn').className) $('warn').className = '';
}
function step(raw) {
  slow = Math.max(0, slow - raw); const dt = raw * (slow > 0 && !calm ? .3 : 1) * (dead > 0 ? .35 : 1);
  if (dead > 0) { dead -= raw; s.speed += (14 - s.speed) * (1 - Math.exp(-2 * raw)); s.dist += s.speed * dt; if (dead <= 0) finish(); }
  else if (live || demo) { const n = Math.max(1, Math.ceil(dt * 120 - .01)), h = dt / n; for (let i = 0; i < n && !s.over && (live || demo); i++) { if (demo) autopilot(s); else if (keys.size) { s.tx += ((keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0)) * 19 * h; s.ty += ((keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0)) * 17 * h; } events(fly(s, h, rA, rB)); if (lesson && live) study(learn(s, h)); } }
  if (demo && s.dist > LEG * SCENES.length) reset(); snd.tick(); return dt;
}
// 新手教學：畫面中間一次只說一件事，做到了才換下一件
const TEACH = { steer: [() => touch ? '手指左右滑動' : '左右移動滑鼠', '飛鼠會跟著你轉彎'], roll: [() => touch ? '按「桶滾」' : '按滑鼠右鍵', '桶滾時撞到只會彈開，也躲得過狩獵者'], flip: [() => touch ? '按「後空翻」' : '滾動滑鼠滾輪', '時間變慢，擦身分數加倍'], drill: [() => touch ? '按「螺旋鑽」' : '按滑鼠左鍵', '衝刺撞碎前面的石頭，還能治好傷'] };
function study(r) {
  if (r === 'done') { store.set('glide-taught', true); snd.fx('dodge'); return begin(false); } if (r === 'next') snd.fx('ready');
  if (r || s.shown === undefined) { s.shown = 1; const k = LESSONS[s.lesson], q = TEACH[k]; $('teach').hidden = false; $('step').textContent = `${s.lesson + 1}／${LESSONS.length}`; $('ask').textContent = q[0](); $('why').textContent = q[1]; for (const b in COST) $(b).classList.toggle('hint', b === k); }
}
function begin(first) { // first：先上教學再正式起飛
  reset(); lesson = first; if (first) teach(s); demo = paused = false; live = true; grab = null; panel(); if (first) study(''); else place(); track('game_start', { game: 'glide', mode: first ? 'lesson' : daily ? 'daily' : 'free' });
}
function reset() { if (W) { W.clear(); W.setSeason(season()); W.setSquirrel(mine); } s = createFlight(daily ? dayStart(daily) : from); rA = daily ? seeded('路' + daily) : Math.random; rB = daily ? seeded('風' + daily) : Math.random; lesson = false; gained = []; tipAt = tipT = 0; $('tip').hidden = true; $('teach').hidden = true; for (const b in COST) $(b).classList.remove('hint'); slow = dead = 0; $('warn').className = $('place').className = ''; }

// ---- 畫質：跑不動就先降解析度，再關陰影與毛髮層數 ----
const MODES = ['auto', 'fast', 'fine'], MODE = { auto: '自動', fast: '流暢優先', fine: '極致' }; let mode = store.get('glide-quality', 'auto'); if (!MODES.includes(mode)) mode = 'auto';
const PC = !touch && (navigator.hardwareConcurrency || 4) >= 6;
const wanted = () => mode === 'fast' ? 0 : mode === 'fine' ? (touch ? 2 : 3) : Math.min(store.get('glide-auto2', 9), touch || (navigator.hardwareConcurrency || 4) < 4 ? 1 : PC ? 3 : 2);
let bad = 0, seen = 0, settle = 0, calmT = 0, wait = 8;
function watch(ms) { // 目標每秒 60 格：每 24 格看一次，慢了就先降解析度，再降一級畫質；一直很順就慢慢調回來
  if (ms > 200) return; if (settle > 0) { settle--; return; } bad += ms; if (++seen < 24) return; const avg = bad / seen; bad = seen = 0;
  if (avg < 17.6) { calmT += avg * .024; if (calmT > wait && W.scaleUp()) { calmT = 0; settle = 20; tried = true; } return; } if (avg < 18.6) return; calmT = 0; settle = 20; if (tried) { wait = Math.min(120, wait * 3); tried = false; } // 調高後變慢，下次就等久一點再試
  if (mode === 'fine' || (W.quality > 0 && avg > 30) || !W.scaleDown()) { if (mode === 'fine') return void W.scaleDown(); if (W.quality > 0) { W.setQuality(W.quality - 1); store.set('glide-auto2', W.quality); } }
}
let tried = false;
let visible = true, hold = false;
function frame(t) {
  requestAnimationFrame(frame); const ms = t - last, now = Math.min(.05, ms / 1000 || 0), raw = Math.abs(now - even) < .004 ? even + (now - even) * .2 : now; even += (now - even) * .06; // 螢幕更新時間有小誤差，抹平後移動更順
   last = t; if (hold || paused || document.hidden || !visible) return;
  tips(raw); watch(ms); W.draw(s, step(raw), raw, { dead, calm }); hud();
}
const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (!visible && live) pause(); }); io.observe(cv);

// ---- 操作 ----
const keys = new Set(), KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }, SKILL = { Space: 'drill', KeyQ: 'roll', KeyE: 'flip', Digit1: 'roll', Digit2: 'flip', Digit3: 'drill', ShiftLeft: 'roll' }; let grab = null, wheelAt = 0;
const aim = e => { const r = cv.getBoundingClientRect(), k = Math.min(r.width, r.height * 1.25); s.tx = clampTo(((e.clientX - r.left) - r.width / 2) / k * 2 * HALF * 1.15, -HALF, HALF); s.ty = 7 - ((e.clientY - r.top) / r.height - .5) * 15; };
cv.addEventListener('pointerdown', e => { e.preventDefault(); if (!live) return; if (e.pointerType === 'mouse' && e.button === 2) { holdRoll(true); s.byMouse = true; } if (e.pointerType === 'mouse') return doTrick(e.button === 2 ? 'roll' : e.button === 1 ? 'flip' : 'drill'); if (grab) return doTrick('roll'); cv.setPointerCapture(e.pointerId); grab = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
cv.addEventListener('pointermove', e => { if (!live || paused) return; if (e.pointerType === 'mouse') return aim(e); if (!grab || grab.id !== e.pointerId) return; const k = 23 / Math.min(W.size[0], 460); s.tx = clampTo(s.tx + (e.clientX - grab.x) * k, -HALF, HALF); s.ty = clampTo(s.ty - (e.clientY - grab.y) * k, LOW, TOPY); grab.x = e.clientX; grab.y = e.clientY; });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (grab && grab.id === e.pointerId) grab = null; });
for (const t of ['pointerup', 'pointermove']) addEventListener(t, e => { if (e.pointerType === 'mouse' && s.hold && s.byMouse && !(e.buttons & 2)) holdRoll(false); }); // 按住右鍵移動時，放開不一定在畫面裡
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { if (!live || paused) return; e.preventDefault(); if (e.timeStamp - wheelAt > 500) { wheelAt = e.timeStamp; doTrick('flip'); } }, { passive: false });
for (const k in COST) { $(k).addEventListener('pointerdown', e => { e.preventDefault(); if (k === 'roll') { holdRoll(true); try { $(k).setPointerCapture(e.pointerId); } catch (x) {} } doTrick(k); }); $(k).addEventListener('click', e => { if (e.detail === 0) doTrick(k); }); $(k).addEventListener('contextmenu', e => e.preventDefault()); }
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('roll').addEventListener(t, () => holdRoll(false));
$('hold').addEventListener('click', () => { if (live) pause(); });
$('skip').addEventListener('click', () => { if (live && lesson) study('done'); });
addEventListener('keydown', e => {
  if (!live) return; if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); }
  if (SKILL[e.code] && !paused) { e.preventDefault(); if (!e.repeat) { if (SKILL[e.code] === 'roll') holdRoll(true); doTrick(SKILL[e.code]); } }
  if (e.code === 'Escape' || e.code === 'KeyP') paused ? resume() : pause();
});
addEventListener('keyup', e => { keys.delete(KEY[e.code]); if (SKILL[e.code] === 'roll') holdRoll(false); }); addEventListener('blur', () => { keys.clear(); holdRoll(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden && live) pause(); });

// ---- 面板 ----
const SIZE = ['小', '中', '大'], size = () => { const v = store.get('glide-size', 1); return SIZE[v] ? v : 1; }, fitBtn = () => stage.style.setProperty('--k', [.8, 1, 1.25][size()] * (touch ? 1 : .85)); fitBtn();
const best = () => store.get('glide-best', 0), row = (name, list, act, on) => `<p class="pick" id="p-${act}">${name}</p><div class="hills" role="group" aria-labelledby="p-${act}">${list.map((q, i) => `<button data-do="${act}" data-i="${i}" aria-pressed="${i === on}">${q}</button>`).join('')}</div>`, opts = () => `<div class="opts"><button class="snd" data-do="music">音樂：${VOL[snd.lv.m]}</button><button class="snd" data-do="fx">音效：${VOL[snd.lv.f]}</button><button class="snd" data-do="quality">畫質：${MODE[mode]}${mode === 'auto' ? `（目前${['低', '中', '高', '極致'][W.quality]}）` : ''}</button><button class="snd" data-do="size">按鈕大小：${SIZE[size()]}</button></div>`;
const DEX = [ // 圖片在 dex.webp，由左到右同順序
  ['eagle', '熊鷹', '台灣最大型的留鳥猛禽之一，羽冠和翅膀上的橫斑是特徵。主要獵物包括飛鼠。'], ['black', '林鵰', '一身黑褐色，翅膀又長又寬，常貼著樹冠慢慢盤旋。研究人員拍過牠帶飛鼠回巢。'], ['owl', '褐林鴞', '夜裡出沒的大型貓頭鷹，飛行很安靜。帶回巢的獵物以大赤鼯鼠和白面鼯鼠最常見。'], ['marten', '黃喉貂', '喉嚨到胸前是亮黃色，會爬樹也會追獵。從低海拔到高山都有紀錄，也會吃果實和蜂蜜。']
], SQT = ['白臉白肚、紅褐色的背。體長 35 到 43 公分，中高海拔森林較常見。', '台灣最大的飛鼠，全身赤褐色。體長 45 到 50 公分，分布在海拔 100 到 2,600 公尺。', '台灣最小的飛鼠，背部暗黃褐色，耳朵邊有黑色長毛。頭和身體只有 17 到 20 公分。'];
const pic = (i, on) => `<i class="pic${on ? '' : ' dark'}" style="background-position:${i / 6 * 100}% 0"></i>`;
const asked = /daily/.test(location.search), fly1 = '<button class="go" data-do="play">起飛</button>'; // 從朋友的每日挑戰連結進來，就把挑戰放第一個
const VIEW = {
  load: () => '<h1>飛鼠衝峽谷</h1><p id="load" role="status">正在載入峽谷</p><div class="bar"><i id="lb"></i></div>',
  fail: () => '<h2>這台裝置開不了</h2><p>這款遊戲需要瀏覽器的 3D 功能（WebGL 2）。請更新瀏覽器，或重新整理再試一次。</p><a class="go" href="../">玩其他小遊戲</a>',
  start: () => { const day = taiwanDay(), db = dayBest(day), k = dayStart(day); return `<h1>飛鼠衝峽谷</h1><p class="ver">第 6 版：新招式收翼、俯衝拉升、蹬壁</p>${best() ? `<p>你的紀錄：${best().toLocaleString()} 分</p>` : '<p>飛過台灣七座山，躲開會抓飛鼠的動物。</p>'}${asked ? '' : fly1}<button class="go day" data-do="daily">每日挑戰　${dayText(day)}<small>${SCENES[k].name}出發，所有人同一條路線${db ? `，你今天最高 ${db.toLocaleString()} 分` : ''}</small></button>${asked ? fly1 : ''}${row('從哪座山出發', SCENES.map(q => q.name.replace('尖山', '')), 'hill', from)}${row(`季節（現在是${SEASONS[seasonOf(day)]}天）`, SEASONS, 'season', season())}<div class="opts"><button class="snd" data-do="dex">飛鼠與圖鑑 ${found()}／4</button><button class="snd" data-do="learn">操作教學</button></div>${opts()}`; },
  dex: () => `<h2>飛鼠與圖鑑</h2><p>躲過狩獵者就會收集到牠。三種飛鼠只有外觀不同，操作和分數都一樣。</p><h3>選飛鼠</h3><ul class="list">${SQUIRRELS.map((q, i) => `<li>${pic(i, open(i))}<div><b>${q.name}</b><p>${open(i) ? SQT[i] : `收集 ${q.need} 種狩獵者就能解鎖，目前 ${found()} 種。`}</p>${open(i) ? `<button class="use" data-do="use" data-i="${i}" aria-pressed="${i === mine}">${i === mine ? '使用中' : '換成這隻'}</button>` : ''}</div></li>`).join('')}</ul><h3>狩獵者</h3><ul class="list">${DEX.map(([k, n, t], i) => `<li>${pic(i + 3, dex[k])}<div><b>${dex[k] ? n : '還沒遇過'}</b><p>${dex[k] ? `${t}已躲過 ${dex[k]} 次。` : `在${SCENES.filter(q => q.hunter.includes(k)).map(q => q.name).join('、')}出沒。`}</p></div></li>`).join('')}</ul><button class="go" data-do="back">回到開始畫面</button>`,
  pause: () => `<h2>暫停中</h2><button class="go" data-do="resume">繼續飛</button>${opts()}`,
  end: () => `<h2>${s.record ? '新紀錄' : '撞在' + SCENES[sceneAt(s, s.dist)].name}</h2>${daily ? `<p>${dayText(daily)} 每日挑戰</p>` : ''}<p class="n">${score(s).toLocaleString()}</p><p>飛了 ${Math.round(s.dist).toLocaleString()} 公尺，最高時速 ${Math.round(s.top * 3.6)} 公里。擦身 ${s.near} 次，躲過狩獵者 ${s.dodged} 次，撞碎 ${s.smash} 個障礙。</p>${gained.map(q => `<p class="won">解鎖了${q.name}，到圖鑑就能換上。</p>`).join('')}${s.record ? '' : `<p>${daily ? '你今天最高' : '你的紀錄'}：${(daily ? dayBest(daily) : best()).toLocaleString()} 分</p>`}<button class="go" data-do="again">馬上再飛</button><button class="go alt" data-do="share">${daily ? '找朋友比今天的分數' : '分享成績'}</button><div class="opts"><button class="snd" data-do="back">回到開始畫面</button><button class="snd" data-do="dex">飛鼠與圖鑑</button></div><p id="shared" role="status"></p>`
};
let now = ''; function panel(v = '') { now = v; $('over').hidden = !v; $('over').innerHTML = v ? `<div class="box ${v}">${VIEW[v]()}</div>` : ''; stage.classList.toggle('playing', !v); }
function finish() { const p = score(s); if (daily) { s.record = p > dayBest(daily); if (s.record) store.set('glide-daily', { day: daily, best: p }); } else s.record = p > best(); if (p > best()) store.set('glide-best', p); track('game_end', { game: 'glide', score: p, mode: daily ? 'daily' : 'free' }); panel('end'); const b = $('over').querySelector('button'); if (b) b.focus({ preventScroll: true }); }
const loud = (k, key) => { snd.lv[k] = (snd.lv[k] + 1) % 4; store.set(key, snd.lv[k]); if (snd.on) snd.init(); snd.level(); if (paused && snd.c) snd.c.suspend(); panel(now); };
function pause() { s.hold = false;  paused = true; keys.clear(); if (snd.c) snd.c.suspend(); panel('pause'); }
function resume() { paused = false; grab = null; if (snd.c) snd.c.resume(); panel(); }
$('over').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  ({ play() { snd.init(); daily = null; b.blur(); begin(!store.get('glide-taught', false)); }, resume,
    daily() { snd.init(); daily = taiwanDay(); b.blur(); begin(!store.get('glide-taught', false)); },
    again() { snd.init(); b.blur(); begin(false); }, // 每日挑戰跨過午夜，仍飛同一天的路線
    learn() { snd.init(); daily = null; b.blur(); begin(true); },
    dex() { panel('dex'); $('over').scrollTop = 0; }, back() { daily = null; demo = true; reset(); panel('start'); $('over').scrollTop = 0; },
    use() { mine = +b.dataset.i; store.set('glide-mine', mine); W.setSquirrel(mine); panel('dex'); $('over').querySelector('.use[aria-pressed=true]').focus({ preventScroll: true }); },
    season() { picked = +b.dataset.i === seasonOf(taiwanDay()) ? -1 : +b.dataset.i; store.set('glide-season', picked); W.setSeason(season()); panel('start'); $('over').querySelector(`[data-do=season][data-i="${b.dataset.i}"]`).focus({ preventScroll: true }); },
    music() { loud('m', 'glide-music'); }, fx() { loud('f', 'glide-fx'); },
    size() { store.set('glide-size', (size() + 1) % 3); fitBtn(); panel(now); },
    quality() { mode = MODES[(MODES.indexOf(mode) + 1) % 3]; store.set('glide-quality', mode); if (mode === 'auto') store.set('glide-auto2', 9); W.setQuality(wanted()); settle = 30; panel(now); if (paused) W.draw(s, 0, 0, { dead, calm }); },
    hill() { from = +b.dataset.i; store.set('glide-from', from); demo = true; reset(); panel('start'); $('over').querySelector('[data-do=hill][aria-pressed=true]').focus({ preventScroll: true }); },
    share: () => shareGame(daily ? '/games/glide/?daily' : '/games/glide/', `我在「飛鼠衝峽谷」${daily ? dayText(daily) + ' 每日挑戰' : ''}從${SCENES[s.start].name}飛到${SCENES[sceneAt(s, s.dist)].name}，飛了 ${Math.round(s.dist)} 公尺，拿到 ${score(s)} 分，最高時速 ${Math.round(s.top * 3.6)} 公里。${daily ? '今天大家飛同一條路線，換你試試。' : ''}`, $('shared')) })[b.dataset.do]();
});
panel('load');
try { W = await createWorld(cv, wanted(), k => { $('lb').style.transform = `scaleX(${k})`; }); W.setSeason(season()); W.setSquirrel(mine); W.warm(s); W.draw(s, 0, 0, { dead, calm }); } catch (e) { console.error(e); return panel('fail'); }
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); live = false; hold = true; panel('fail'); });
settle = 60; panel('start'); requestAnimationFrame(frame); if (W.quality > 2) W.sharpen();
if (location.hostname === 'localhost') window.__glide = { W, tip: tips, hold(v) { hold = v; }, get s() { return s; }, get demo() { return demo; }, warp(d, k) { if (k !== undefined) from = k; reset(); s.leg = Math.floor(d / LEG); s.dist = d; s.nextD = d + 60; s.nextZone = d + 90; s.nextHawk = d + 900; s.t = d / 60; }, tick: step, run(sec, dt = 1 / 30) { let r = 0; for (let i = 0; i < sec / dt; i++) r = step(dt); W.S.x = s.x * .76; W.S.y = s.y * .8 + 2.75; W.draw(s, dt, dt, { dead, calm }); W.draw(s, r, dt, { dead, calm }); hud(); } }; // 只供本機測試
})();
