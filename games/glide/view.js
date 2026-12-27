// 飛鼠衝峽谷的畫面、操作與聲音。世界座標：玩家固定在 z = 0，前方是 -z。
{
const $ = id => document.getElementById(id), T = THREE, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V3 = (x, y, z) => new T.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, ease = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt));
let gl; try { gl = new T.WebGLRenderer({ canvas: $('cv'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('over').innerHTML = '<div class="box"><h1>飛鼠衝峽谷</h1><p>這個瀏覽器不支援 3D 畫面。請更新瀏覽器，或換一支手機試試。</p></div>'; throw e; }
let ratio = Math.min(devicePixelRatio || 1, 1.75);

// ---- 讓峽谷彎曲：所有材質在頂點階段依距離平方位移 ----
const bend = { value: new T.Vector2() };
T.ShaderChunk.project_vertex = T.ShaderChunk.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;', 'mvPosition.xy += uBend * mvPosition.z * mvPosition.z;\ngl_Position = projectionMatrix * mvPosition;');
const bendy = (m, u = bend) => { m.onBeforeCompile = s => { s.uniforms.uBend = u; s.vertexShader = 'uniform vec2 uBend;\n' + s.vertexShader; }; return m; };
const rockMat = bendy(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
const softMat = bendy(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
const glow = (color, o = {}) => bendy(new T.MeshBasicMaterial({ color, transparent: true, ...o }));

const scene = new T.Scene(), cam = new T.PerspectiveCamera(65, 1, .1, 420), hemi = new T.HemisphereLight('#fff', '#456', 1.6), sun = new T.DirectionalLight('#fff', 2.4);
scene.fog = new T.Fog('#fff', 35, 300); scene.add(hemi, sun, sun.target); sun.position.set(-20, 34, 16);
// 每 1200 公尺換一個時段
const SKY = [
  { fog: '#ffd9ae', top: '#4f93bf', sun: '#fff0cf', hi: '#ffe9cf', lo: '#5c7a86', s: 2.7, h: 1.5, water: '#79c2c4' },
  { fog: '#c3ecec', top: '#1f86cf', sun: '#ffffff', hi: '#e2fbff', lo: '#5f8f7a', s: 2.9, h: 1.7, water: '#4cc9c4' },
  { fog: '#ff8a5c', top: '#5a2f86', sun: '#ffb06b', hi: '#ffb6a0', lo: '#5b3a6e', s: 2.8, h: 1.4, water: '#7f7fc0' },
  { fog: '#27407c', top: '#080d2b', sun: '#a9c4ff', hi: '#7f9be8', lo: '#28345f', s: 2.3, h: 1.7, water: '#3f6fc0' }
].map(p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? new T.Color(v) : v])));
const now = { fog: new T.Color(), top: new T.Color(), water: new T.Color() };

// ---- 造型工具 ----
const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function bake(parts) { // 把 [幾何, 顏色函式或顏色, 位移] 合成一個
  const pos = [], col = [], c = new T.Color(), v = V3();
  for (const [g0, color, m, rough = 0] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (rough) { const k = [Math.round(v.x * 50) / 50, Math.round(v.y * 50) / 50, Math.round(v.z * 50) / 50]; v.x += (hash(...k) - .5) * rough; v.y += (hash(k[1], k[2], k[0]) - .5) * rough; v.z += (hash(k[2], k[0], k[1]) - .5) * rough; }
      if (m) v.applyMatrix4(m); pos.push(v.x, v.y, v.z);
    }
    for (let i = 0; i < p.count; i += 3) { const j = pos.length - (p.count - i) * 3; c.set(typeof color === 'function' ? color((pos[j] + pos[j + 3] + pos[j + 6]) / 3, (pos[j + 1] + pos[j + 4] + pos[j + 7]) / 3, (pos[j + 2] + pos[j + 5] + pos[j + 8]) / 3) : color); for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const M = (x, y, z, sx = 1, sy = sx, sz = sx, rz = 0, rx = 0, ry = 0) => new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V3(sx, sy, sz));
const add = (g, m, to = scene) => { const o = new T.Mesh(g, m); o.frustumCulled = false; to.add(o); return o; };

// ---- 峽谷 ----
const LEN = 80, walls = [];
const PROFILE = [[-3, 9.6], [1, 10], [4, 10.4], [8, 10.2], [12, 11.4], [17, 11], [23, 13.5], [30, 14.5], [37, 18], [40, 24], [43, 44]];
function wallGeo(side, seed) {
  const N = 12, pos = [], at = (i, j) => { const u = i / N, w = Math.sin(u * Math.PI), y = PROFILE[j][0], n = hash(i + seed * 17, j, side) * w; return [side * (PROFILE[j][1] + n * (2.5 + j * .35)), y + (hash(j, i + seed, 3) - .5) * 2.4 * w, -u * LEN]; };
  for (let j = 0; j < PROFILE.length - 1; j++) for (let i = 0; i < N; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), q = side < 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]; q.forEach(p => pos.push(...p)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const parts = [[g, (x, y, z) => { const n = hash(Math.round(x), Math.round(y * 2), Math.round(z)); if (y > 38.5) return n > .5 ? '#4f8a4a' : '#3c743f'; if (y > 29 && n > .62) return '#5c9150'; const b = Math.sin(y * .75 + z * .09 + seed) + n * .8; return b > 1.15 ? '#f1efe6' : b > .1 ? '#cdd2cf' : b > -.5 ? '#a4afb2' : '#7b8a92'; }]];
  const ball = new T.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 16; i++) { const z = -hash(i, seed, 5) * LEN, low = i > 9, y = low ? 14 + hash(i, 2, seed) * 14 : 41.5, x = side * (low ? 12.8 : 20 + hash(i, 4, seed) * 11), r = low ? 1.1 + hash(i, 1, 1) : 2.6 + hash(i, 1, 1) * 2.4; parts.push([ball, ['#3f7f45', '#5a9a4c', '#79ae52'][i % 3], M(x, y, z, r, r * .9, r), .3]); }
  return bake(parts);
}
const VAR = [0, 1, 2, 3].map(k => [wallGeo(-1, k + 1), wallGeo(1, k + 5)]);
for (let i = 0; i < 6; i++) { const g = new T.Group(); add(VAR[i % 4][0], rockMat, g); add(VAR[(i + 1) % 4][1], rockMat, g); scene.add(g); walls.push(g); }
// 溪水
const wc = document.createElement('canvas'); wc.width = wc.height = 256; { const x = wc.getContext('2d'); x.fillStyle = '#b8b8b8'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 130; i++) { x.fillStyle = `rgba(255,255,255,${.12 + hash(i, 1, 2) * .6})`; const h = 10 + hash(i, 3, 4) * 60, a = hash(i, 5, 6) * 256, b = hash(i, 7, 8) * 256; for (const o of [0, -256]) x.fillRect(a, b + o, 1 + hash(i, 9, 1) * 5, h); } }
const wt = new T.CanvasTexture(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(2, 9); wt.colorSpace = T.SRGBColorSpace;
const waterMat = bendy(new T.MeshLambertMaterial({ map: wt })), water = add(new T.PlaneGeometry(26, 400, 1, 40).rotateX(-Math.PI / 2), waterMat); water.position.set(0, -.6, -180);
// 天空
const skyGeo = new T.SphereGeometry(390, 16, 12), skyCol = new T.Float32BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3); skyGeo.setAttribute('color', skyCol);
const flat = { value: new T.Vector2() }, sky = new T.Mesh(skyGeo, bendy(new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }), flat)); sky.renderOrder = -2; scene.add(sky);
const disc = new T.Mesh(new T.CircleGeometry(26, 40), bendy(new T.MeshBasicMaterial({ color: '#fff6da', fog: false, depthWrite: false }), flat)); disc.position.set(20, 86, -360); disc.renderOrder = -1; scene.add(disc);

// ---- 飛鼠 ----
const squirrel = new T.Group(), fur = '#a8421f', dark = '#7a2c16', cream = '#ffe8c9'; scene.add(squirrel);
{ const s = new T.SphereGeometry(1, 14, 10), cone = new T.ConeGeometry(.5, 1, 6);
  add(bake([[s, (x, y) => y < -.12 ? cream : fur, M(0, 0, .05, .42, .3, .86)], [s, (x, y) => y < .02 ? cream : fur, M(0, .13, -.88, .37, .33, .38)], [cone, dark, M(-.2, .47, -.84, .24, .3, .2, .25)], [cone, dark, M(.2, .47, -.84, .24, .3, .2, -.25)],
    [new T.TorusGeometry(.345, .06, 6, 18), '#16b8b0', M(0, .15, -.92, 1, 1, 1, 0, -.15)], [s, '#d8fffb', M(-.16, .19, -1.2, .13, .13, .08)], [s, '#d8fffb', M(.16, .19, -1.2, .13, .13, .08)]]), softMat, squirrel).material = bendy(new T.MeshLambertMaterial({ vertexColors: true, emissive: '#33120a' })); }
// 飛膜：左右各一片，邊緣會隨風抖動
const NU = 9, NV = 5, memPos = new Float32Array((NU * NV) * 2 * 3), memCol = new Float32Array(memPos.length), memIdx = [];
for (let k = 0; k < 2; k++) for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const n = k * NU * NV + i * NV + j, c = new T.Color(j === NV - 1 ? '#ffd9a8' : j === 0 ? fur : '#cf5f30'); memCol.set([c.r, c.g, c.b], n * 3); if (i < NU - 1 && j < NV - 1) memIdx.push(n, n + 1, n + NV, n + 1, n + NV + 1, n + NV); }
const mem = new T.BufferGeometry(); mem.setAttribute('position', new T.BufferAttribute(memPos, 3)); mem.setAttribute('color', new T.BufferAttribute(memCol, 3)); mem.setIndex(memIdx); add(mem, softMat, squirrel);
const pawM = bendy(new T.MeshLambertMaterial({ color: cream })), pawG = new T.SphereGeometry(.12, 8, 6), paws = [0, 1, 2, 3].map(() => add(pawG, pawM, squirrel));
const tail = Array.from({ length: 8 }, (_, i) => { const o = add(new T.SphereGeometry(.13 + .15 * Math.sin((i + 1) / 9 * Math.PI), 9, 7), bendy(new T.MeshLambertMaterial({ color: i > 5 ? '#5a2114' : i % 2 ? dark : fur })), squirrel); o.scale.y = .8; return { o, x: 0, y: 0 }; });
function pose(t, s, dt) {
  const tuck = s.dash > 0 ? .5 : 1, brake = Math.max(-.3, Math.min(.3, s.vy * .012));
  for (let k = 0; k < 2; k++) { const side = k ? 1 : -1; for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const u = i / (NU - 1), v = j / (NV - 1), span = (1.5 - .42 * Math.sin(u * Math.PI) - u * .12) * (tuck * .55 + .45), n = (k * NU * NV + i * NV + j) * 3; memPos[n] = side * (.25 + v * (span - .25)); memPos[n + 1] = .06 + Math.sin(v * 2.4) * .2 - v * brake + Math.sin(t * 34 + u * 7 + k) * .055 * v * Math.sin(u * Math.PI); memPos[n + 2] = -.78 + u * 1.62 + (1 - tuck) * v * .8; } }
  mem.attributes.position.needsUpdate = true; mem.computeVertexNormals();
  [[0, 0], [1, 0], [0, NU - 1], [1, NU - 1]].forEach(([k, i], q) => { const n = (k * NU * NV + i * NV + NV - 1) * 3; paws[q].position.set(memPos[n], memPos[n + 1], memPos[n + 2]); });
  let px = 0, py = 0; tail.forEach((q, i) => { const r = 16 - i * 1.4; q.x = ease(q.x, px - s.vx * .013, r, dt); q.y = ease(q.y, py - s.vy * .011, r, dt); px = q.x; py = q.y; q.o.position.set(q.x + Math.sin(t * 9 - i * .7) * .02 * i, .08 + q.y + i * .035, .95 + i * .235); });
}
// 影子與腳尖氣流
const shadow = add(new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2), glow('#04202a', { opacity: .35, depthWrite: false }));
const TR = 14, trails = [-1, 1].map(side => { const g = new T.BufferGeometry(), p = new Float32Array(TR * 6), idx = []; for (let i = 0; i < TR - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(idx); return { side, p, g, m: add(g, glow('#ffffff', { opacity: .3, side: T.DoubleSide, depthWrite: false })), pts: [] }; });

// ---- 障礙 ----
const CYL = new T.CylinderGeometry(.86, 1.12, 24, 7, 6), ROCK = new T.IcosahedronGeometry(1, 1), LOG = new T.CylinderGeometry(1, 1, 30, 9, 8).rotateZ(Math.PI / 2);
const stone = (x, y, z) => { const n = hash(Math.round(x * 3), Math.round(y * 3), Math.round(z * 3)); return n > .75 ? '#6b7486' : n > .35 ? '#4d566b' : '#394156'; };
const G = {
  pillar: [0, 1, 2].map(k => bake([[CYL, (x, y, z) => y > 7 && hash(x, y, z) > .4 ? '#5d9450' : stone(x, y, z + k), M(0, 0, 0, 1, 1, 1, 0, 0, k), .3]])),
  rock: [0, 1].map(k => bake([[ROCK, stone, M(0, 0, 0, 1, 1, 1, k), .28]])),
  log: bake([[LOG, (x, y, z) => y > .45 ? '#6fa04f' : hash(x, y, z) > .5 ? '#7b4a2b' : '#5f361f', M(0, 0, 0), .16], ...[-6, -2.5, 1.5, 5, 7.5].map((x, i) => [new T.ConeGeometry(.16, 1.2 + i % 3 * .7, 4), '#86b85c', M(x, -1.3 - i % 3 * .3, 0, 1, 1, 1, Math.PI)])]),
  cliff: [-1, 1].map(side => bake([[new T.BoxGeometry(16, 26, 5.4, 6, 9, 2), (x, y, z) => y > 11 ? '#5d9450' : stone(x, y, z), M(side * 8, 0, 0), .55]]))
};
function gateGeo(o) {
  const sh = new T.Shape(); sh.moveTo(-14, -3); sh.lineTo(14, -3); sh.lineTo(14, 17); sh.lineTo(7, 20); sh.lineTo(-6, 19); sh.lineTo(-14, 17); sh.closePath();
  const h = new T.Path(); h.absarc(o.x, o.y, o.r, 0, Math.PI * 2, true); sh.holes.push(h);
  return bake([[new T.ExtrudeGeometry(sh, { depth: 2.4, bevelEnabled: false, curveSegments: 9 }), stone, M(0, 0, -1.2)], [new T.TorusGeometry(o.r + .16, .2, 5, 26), '#ffd166', M(o.x, o.y, 1.25)]]);
}
const rowMesh = new Map();
function build(w) {
  const g = new T.Group();
  w.shapes.forEach((o, i) => {
    const k = (w.id + i) % 3; let m;
    if (o.k === 'pillar') { m = add(G.pillar[k], rockMat, g); m.position.set(o.x, 7, 0); m.scale.set(o.r, 1, o.r); }
    if (o.k === 'log') { m = add(G.log, rockMat, g); m.position.set(0, o.y, 0); m.scale.set(1, o.r, o.r); }
    if (o.k === 'rock') { m = add(G.rock[k % 2], rockMat, g); m.scale.setScalar(o.r); m.userData = o; }
    if (o.k === 'cliff') { m = add(G.cliff[o.side < 0 ? 0 : 1], rockMat, g); m.position.set(o.x + o.side * .2, 6, 0); }
    if (o.k === 'gate') { m = add(gateGeo(o), rockMat, g); m.userData.own = true; }
  });
  scene.add(g); rowMesh.set(w, g);
}
const drop = (w, g) => { scene.remove(g); g.children.forEach(c => c.userData.own && c.geometry.dispose()); rowMesh.delete(w); };

// ---- 大量小物件：果子、碎石、風線 ----
const inst = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; scene.add(o); return o; };
const fruitM = inst(new T.IcosahedronGeometry(.34, 1), bendy(new T.MeshLambertMaterial({ color: '#ffb52e', emissive: '#c25a00' })), 140);
const bitM = inst(new T.TetrahedronGeometry(1), bendy(new T.MeshLambertMaterial({ color: '#ffffff', flatShading: true })), 240);
const windM = inst(new T.BoxGeometry(.035, .035, 1), glow('#ffffff', { opacity: .3, depthWrite: false }), 90);
const wind = Array.from({ length: 90 }, () => ({ x: (Math.random() - .5) * 26, y: Math.random() * 18, z: -Math.random() * 130 }));
let bits = []; const mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler();
function shatter(x, y, z, n, colors, power) { for (let i = 0; i < n && bits.length < 240; i++) { const a = Math.random() * 6.3, v = Math.random() * power; bits.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 4, vz: -Math.random() * power * 1.6, s: .12 + Math.random() * .5, r: a, t: 1 + Math.random() * .5, c: new T.Color(colors[i % colors.length]) }); } }

// ---- 聲音：風聲、音效、節奏全部即時合成 ----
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
  tick() { if (!this.c) return; const t = this.c.currentTime, k = live ? s.speed / 90 : 0; this.wg.gain.setTargetAtTime(k * k * .34, t, .1); this.wf.frequency.setTargetAtTime(300 + k * 900, t, .1); this.mus.gain.setTargetAtTime(live ? .34 : 0, t, .15); this.lp.frequency.setTargetAtTime(s.dash > 0 ? 4200 : 500 + s.t * 12 + s.streak * 190, t, .1); },
  fx(k, v = 0) {
    if (!this.c || !this.on) return; const t = this.c.currentTime, o = this.out;
    if (k === 'near') { this.hiss(700, 3600, t, .26, .85, o); const f = 520 * 2 ** (Math.min(9, v) / 12 * 2); this.osc('triangle', f, f * 1.5, t, .16, .22, o); }
    if (k === 'fruit') this.osc('sine', 1050, 1400, t, .07, .09, o); if (k === 'ready') [660, 880, 1320].forEach((f, i) => this.osc('triangle', f, f, t + i * .07, .16, .2, o));
    if (k === 'dash') { this.hiss(250, 5000, t, .8, 1, o, .5); this.osc('sawtooth', 70, 320, t, .5, .3, o); } if (k === 'smash') { this.hiss(900, 120, t, .35, 1.2, o, .5); this.osc('sine', 130, 35, t, .3, .8, o); }
    if (k === 'hit') { this.hiss(500, 80, t, .5, 1.5, o, .4); this.osc('sine', 100, 28, t, .5, 1, o); }
  }
};

// ---- 遊戲狀態 ----
let s = createFlight(), live = false, demo = true, paused = false, last = 0, acc = 0, slow = 0, shake = 0, roll = 0, fov = 65, clock = 0, dead = 0, wallAt = 0, slowFrames = 0, camX = 0, camY = 8, size = [0, 0];
const buzz = v => { if (navigator.vibrate) try { navigator.vibrate(v); } catch (e) {} };
let popT = 0; const pop = (t, big) => { const p = $('pop'); p.textContent = t; p.className = ''; void p.offsetWidth; p.className = big ? 'go2 big' : 'go2'; popT = 1; };
function events(ev) {
  for (const e of ev) {
    if (demo && e.e !== 'smash') continue;
    if (e.e === 'near') { pop(`${e.close ? '超驚險' : '擦身'} +${e.add}${s.streak > 1 ? `　連續 ${s.streak}` : ''}`, e.close); snd.fx('near', s.streak); if (e.close) { slow = .14; shake = Math.max(shake, .25); buzz(15); } }
    if (e.e === 'fruit') snd.fx('fruit');
    if (e.e === 'ready') { snd.fx('ready'); pop('可以衝刺了'); }
    if (e.e === 'smash' || e.e === 'hit') { const g = rowMesh.get(e.row); if (g) { drop(e.row, g); e.row.gone = true; } } // 撞到就碎掉，鏡頭才不會卡在石頭裡
    if (e.e === 'smash') { shatter(s.x, s.y, -4, 60, ['#6b7486', '#4d566b', '#5d9450', '#ffd166'], 24); shake = .6; if (!demo) { snd.fx('smash'); pop('撞碎 +80'); buzz(30); } }
    if (e.e === 'hit') { shake = 1; slow = .3; snd.fx('hit'); buzz([80, 40, 80]); shatter(s.x, s.y, -3, 50, ['#6b7486', '#4d566b', '#ffe8c9'], 16); $('flash').className = ''; void $('flash').offsetWidth; $('flash').className = 'on'; if (!s.over) pop('受傷了，衝刺可以恢復'); }
    if (e.e === 'over') { dead = 1.1; live = false; }
  }
}
function dash() { if (live && !paused && fire(s)) { snd.fx('dash'); shake = .5; pop('衝刺！', true); buzz(40); } }
function hud() {
  $('pts').textContent = score(s).toLocaleString(); $('kmh').textContent = Math.round(s.speed * 3.6); $('bar').style.transform = `scaleX(${s.dash > 0 ? s.dash / 2.3 : s.energy / 100})`;
  $('dash').className = s.dash > 0 ? 'now' : s.energy >= 100 ? 'ready' : ''; document.querySelector('.stage').classList.toggle('hurt', s.hurt && !demo);
}
function light() {
  const u = s.dist / 1200, i = Math.floor(u), f = Math.max(0, Math.min(1, (u - i - .75) * 4)), a = SKY[i % 4], b = SKY[(i + 1) % 4];
  for (const k of ['fog', 'top', 'water']) now[k].lerpColors(a[k], b[k], f);
  sun.color.lerpColors(a.sun, b.sun, f); hemi.color.lerpColors(a.hi, b.hi, f); hemi.groundColor.lerpColors(a.lo, b.lo, f); sun.intensity = lerp(a.s, b.s, f); hemi.intensity = lerp(a.h, b.h, f);
  scene.fog.color.copy(now.fog); waterMat.color.copy(now.water); disc.material.color.copy(sun.color).lerp(new T.Color('#fff'), .5);
  const p = skyGeo.attributes.position, c = new T.Color(); for (let j = 0; j < p.count; j++) { c.lerpColors(now.fog, now.top, Math.max(0, Math.min(1, (p.getY(j) / 390 - .04) * 2.2))); skyCol.setXYZ(j, c.r, c.g, c.b); } skyCol.needsUpdate = true;
}
function render(dt, raw) {
  clock += dt; const d = s.dist, move = s.speed * dt;
  // 峽谷左右轉、上下起伏
  const bx = (Math.sin(d * .0031) + Math.sin(d * .0071) * .6) * .0011, by = Math.sin(d * .0043) * .00035 - .0002;
  // 飛鼠
  squirrel.position.set(s.x, s.y, 0); const tr = -s.vx * .034 + (s.dash > 0 ? Math.max(0, s.dash - 1.6) / .7 * Math.PI * 2 : 0);
  if (!live && dead > 0) { squirrel.rotation.set(clock * 9, clock * 5, clock * 11); squirrel.position.y -= (1.1 - dead) * 5; squirrel.position.z = -(1.1 - dead) * 5; } else squirrel.rotation.set(s.vy * .02, -s.vx * .012, tr);
  squirrel.visible = !(s.grace > 0 && s.hurt && Math.floor(clock * 14) % 2); pose(clock, s, dt);
  shadow.position.set(s.x, -.45, 0); shadow.scale.setScalar(1.05 - s.y * .05); shadow.material.opacity = .42 - s.y * .022;
  for (const q of trails) { // 腳尖拉出的氣流
    const p = V3(q.side * 1.25, .1, .6).applyEuler(squirrel.rotation).add(squirrel.position); for (const v of q.pts) v.z += move * .3; q.pts.unshift(p); if (q.pts.length > TR) q.pts.pop();
    for (let i = 0; i < TR; i++) { const v = q.pts[Math.min(i, q.pts.length - 1)], w = .035 * (1 - i / TR); q.p.set([v.x - w, v.y, v.z, v.x + w, v.y + w, v.z], i * 6); } q.g.attributes.position.needsUpdate = true; q.m.material.opacity = Math.min(.55, .08 + Math.abs(s.vx) * .02 + (s.dash > 0 ? .3 : 0)); q.m.material.color.set(s.dash > 0 ? '#ffd166' : '#ffffff');
  }
  // 地形
  walls.forEach((g, i) => { const n = Math.floor(d / LEN) + ((i - Math.floor(d / LEN)) % 6 + 6) % 6; g.position.z = d - (n - .3) * LEN; if (g.userData.n !== n) { g.userData.n = n; g.children[0].geometry = VAR[n * 7 % 4][0]; g.children[1].geometry = VAR[(n * 5 + 1) % 4][1]; } });
  wt.offset.y = d / 400 * 9 % 1 + clock * .1;
  for (const w of s.rows) if (!rowMesh.has(w) && !w.gone) build(w);
  for (const [w, g] of rowMesh) { const a = w.d - d; if (a < -5 || !s.rows.includes(w)) { drop(w, g); continue; } g.position.z = -a; for (const m of g.children) if (m.userData.k === 'rock') { m.position.set(m.userData.x, m.userData.y + Math.max(0, a) * .16, 0); m.rotation.set(clock * 2.2, clock * 1.4, 0); } }
  let n = 0; ee.set(0, clock * 4, 0); qq.setFromEuler(ee); for (const f of s.fruit) if (n < 140 && f.d > d - 1.5) fruitM.setMatrixAt(n++, mm.compose(V3(f.x, f.y + Math.sin(clock * 4 + f.d) * .12, d - f.d), qq, V3(1, 1.15, 1))); fruitM.count = n; fruitM.instanceMatrix.needsUpdate = true;
  bits = bits.filter(b => (b.t -= dt) > 0); bits.forEach((b, i) => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 22 * dt; b.z += (b.vz + s.speed * .7) * dt; b.r += 8 * dt; ee.set(b.r, b.r * .7, 0); bitM.setMatrixAt(i, mm.compose(V3(b.x, b.y, b.z), qq.setFromEuler(ee), V3(b.s, b.s, b.s))); bitM.setColorAt(i, b.c); }); bitM.count = bits.length; bitM.instanceMatrix.needsUpdate = true; if (bitM.instanceColor) bitM.instanceColor.needsUpdate = true;
  const fast = Math.max(0, (s.speed - 45) / 80); qq.identity(); wind.forEach((w, i) => { w.z += move * 1.5; if (w.z > 8) { w.z = -110 - Math.random() * 30; w.x = (Math.random() - .5) * 24; w.y = Math.random() * 18; } windM.setMatrixAt(i, mm.compose(V3(w.x, w.y, w.z), qq, V3(1, 1, 3 + fast * 16))); }); windM.count = 90; windM.instanceMatrix.needsUpdate = true; windM.material.opacity = Math.min(.5, .08 + fast * .5);
  // 鏡頭
  const tall = cam.aspect < 1, bank = -s.vx * .011 - bx * 85, still = calm ? 0 : 1; shake = Math.max(0, shake - raw * 1.8); const k = shake * shake * .7 * still;
  camX = ease(camX, s.x * .74, 11, dt); camY = ease(camY, s.y * .78 + 2.5, 11, dt); roll = ease(roll, bank * still, 7, dt); fov = ease(fov, (tall ? 76 : 62) + (Math.min(26, fast * 24) + (s.dash > 0 ? 9 : 0)) * still, 5, raw);
  cam.position.set(camX + (Math.random() - .5) * k, camY + (Math.random() - .5) * k, (tall ? 8 : 6.6) + (s.dash > 0 ? 1 : 0)); cam.lookAt(camX * .96 + s.vx * .03, camY - 1.5 + s.vy * .025, -16); cam.rotateZ(roll); cam.fov = fov; cam.updateProjectionMatrix();
  const c = Math.cos(-roll), q = Math.sin(-roll); bend.value.set(bx * c - by * q, bx * q + by * c);
  sky.position.copy(cam.position); disc.position.x = 20 - bx * 60000; light(); gl.render(scene, cam);
}
function step(raw) {
  slow = Math.max(0, slow - raw); const dt = raw * (slow > 0 && !calm ? .3 : 1) * (dead > 0 ? .35 : 1);
  if (dead > 0) { dead -= raw; s.speed = ease(s.speed, 14, 2, raw); s.dist += s.speed * dt; if (dead <= 0) finish(); }
  else if (live || demo) { acc += dt; while (acc >= 1 / 120 && !s.over) { if (demo) autopilot(s); else if (keys.size) { s.tx += ((keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0)) * 19 / 120; s.ty += ((keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0)) * 17 / 120; } events(fly(s, 1 / 120)); acc -= 1 / 120; } }
  if (demo && s.dist > 4300) reset(); snd.tick(); return dt;
}
function reset() { for (const [w, g] of rowMesh) drop(w, g); s = createFlight(); bits = []; acc = slow = dead = 0; trails.forEach(t => t.pts = []); }
function frame(t) {
  requestAnimationFrame(frame); const raw = Math.min(.05, (t - last) / 1000 || 0); last = t; if (paused || document.hidden || !visible) return;
  // 跑不動就自動降低解析度
  if (raw > .024) slowFrames++; else slowFrames = Math.max(0, slowFrames - .5); if (slowFrames > 45 && ratio > .7) { ratio *= .8; slowFrames = 0; fit(); }
  render(step(raw), raw); hud();
}
let visible = true; const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (!visible && live) pause(); }); io.observe($('cv'));
function fit() { const r = $('cv').getBoundingClientRect(); size = [r.width, r.height]; gl.setPixelRatio(ratio); gl.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); }
const ro = new ResizeObserver(fit); ro.observe($('cv'));

// ---- 操作 ----
const keys = new Set(), KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }, cv = $('cv'); let grab = null;
const aim = e => { const r = cv.getBoundingClientRect(), k = Math.min(r.width, r.height * 1.25); s.tx = ((e.clientX - r.left) - r.width / 2) / k * 2 * HALF * 1.15; s.ty = 7 - ((e.clientY - r.top) / r.height - .5) * 15; };
cv.addEventListener('pointerdown', e => { e.preventDefault(); if (!live) return; if (e.pointerType === 'mouse' || grab) return dash(); cv.setPointerCapture(e.pointerId); grab = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
cv.addEventListener('pointermove', e => { if (!live || paused) return; if (e.pointerType === 'mouse') return aim(e); if (!grab || grab.id !== e.pointerId) return; const k = 23 / Math.min(size[0], 460); s.tx = clampTo(s.tx + (e.clientX - grab.x) * k, -HALF, HALF); s.ty = clampTo(s.ty - (e.clientY - grab.y) * k, LOW, TOPY); grab.x = e.clientX; grab.y = e.clientY; });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (grab && grab.id === e.pointerId) grab = null; });
cv.addEventListener('contextmenu', e => e.preventDefault());
$('dash').addEventListener('pointerdown', e => { e.preventDefault(); dash(); });
$('dash').addEventListener('click', e => { if (e.detail === 0) dash(); });
addEventListener('keydown', e => {
  if (KEY[e.code] && live) { keys.add(KEY[e.code]); e.preventDefault(); }
  if (e.code === 'Space' && live) { e.preventDefault(); if (!e.repeat) dash(); }
  if ((e.code === 'Escape' || e.code === 'KeyP') && live) paused ? resume() : pause();
});
addEventListener('keyup', e => keys.delete(KEY[e.code])); addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden && live) pause(); });

// ---- 面板 ----
const best = () => store.get('glide-best', 0), touch = matchMedia('(pointer:coarse)').matches;
const VIEW = {
  start: () => `<h1>飛鼠衝峽谷</h1><p>${touch ? '手指在畫面上滑動，控制飛行方向。' : '移動滑鼠控制方向，也可以用方向鍵。'}貼著石頭飛過去會集能量，集滿就能衝刺撞碎一切。</p>${best() ? `<p>你的紀錄：${best().toLocaleString()} 分</p>` : ''}<button class="go" data-do="play">起飛</button><button class="snd" data-do="sound">音樂與音效：${snd.on ? '開' : '關'}</button>`,
  pause: () => '<h2>暫停中</h2><button class="go" data-do="resume">繼續飛</button>',
  end: () => `<h2>${s.record ? '新紀錄' : '撞上了'}</h2><p class="n">${score(s).toLocaleString()}</p><p>飛了 ${Math.round(s.dist).toLocaleString()} 公尺，最高時速 ${Math.round(s.top * 3.6)} 公里。擦身 ${s.near} 次，最長連續 ${s.best} 次，撞碎 ${s.smash} 個障礙。</p>${s.record ? '' : `<p>你的紀錄：${best().toLocaleString()} 分</p>`}<button class="go" data-do="play">馬上再飛</button><button class="go alt" data-do="share">分享成績</button><p id="shared" role="status"></p>`
};
function panel(v) { $('over').hidden = !v; $('over').innerHTML = v ? `<div class="box">${VIEW[v]()}</div>` : ''; document.querySelector('.stage').classList.toggle('playing', !v); }
function finish() { const p = score(s); s.record = p > best(); if (s.record) store.set('glide-best', p); track('game_end', { game: 'glide', score: p }); panel('end'); const b = $('over').querySelector('button'); if (b) b.focus({ preventScroll: true }); }
function pause() { paused = true; keys.clear(); if (snd.c) snd.c.suspend(); panel('pause'); }
function resume() { paused = false; grab = null; if (snd.c) snd.c.resume(); panel(); }
$('over').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  ({ play() { snd.init(); reset(); demo = paused = false; live = true; grab = null; roll = 0; panel(); b.blur(); track('game_start', { game: 'glide' }); }, resume,
    sound() { snd.on = !snd.on; store.set('glide-sound', snd.on); if (snd.out) snd.out.gain.value = snd.on ? .7 : 0; panel('start'); },
    share: () => shareGame('/games/glide/', `我在「飛鼠衝峽谷」飛了 ${Math.round(s.dist)} 公尺，拿到 ${score(s)} 分，最高時速 ${Math.round(s.top * 3.6)} 公里。`, $('shared')) })[b.dataset.do]();
});
fit(); panel('start'); requestAnimationFrame(frame);
if (location.hostname === 'localhost') window.__glide = { gl, get s() { return s; }, warp(d) { reset(); s.dist = d; s.nextD = d + 60; s.t = d / 60; } }; // 只供本機測試
}
