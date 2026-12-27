// 飛鼠衝峽谷的 3D 世界：材質、地形、模型與後製。玩家固定在 z = 0，前方是 -z。
async function createWorld(canvas, quality, progress) {
const T = THREE, V3 = (x, y, z) => new T.Vector3(x, y, z), C = c => new T.Color(c), mix = (a, b, k) => a + (b - a) * k, sat = v => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); }, ease = (a, b, r, dt) => mix(a, b, 1 - Math.exp(-r * dt));
const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.enabled = true; gl.toneMapping = T.NoToneMapping;

// ---- 共用著色器：峽谷彎曲、帶陽光色的霧 ----
const U = { uBend: { value: new T.Vector2() }, uSun: { value: V3(0, 0, 1) }, uSunCol: { value: C('#fff') }, uT: { value: 0 }, uD: { value: 0 } };
T.ShaderChunk.common += '\nuniform vec2 uBend;\n';
T.ShaderChunk.project_vertex = T.ShaderChunk.project_vertex.replace('gl_Position =', 'mvPosition.xy += uBend * mvPosition.z * mvPosition.z;\ngl_Position =');
T.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying float vFogDepth; uniform float fogDensity; uniform vec3 uSun; uniform vec3 uSunCol;\n#endif';
T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\nfloat fogF = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); vec2 fq = (gl_FragCoord.xy - uSun.xy) / uSun.z; vec3 fogC = mix(fogColor, uSunCol, exp(-dot(fq, fq) * 5.) * .75);\n#ifdef FOG_ADD\ngl_FragColor.rgb *= 1. - fogF;\n#else\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, fogF);\n#endif\n#endif';
const wrap = (m, edit, key = '') => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U, m.userData.u || {}); if (edit) edit(s); }; m.customProgramCacheKey = () => key + edit; return m; };
const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .15, 900); scene.fog = new T.FogExp2('#fff', .0062);
const sun = new T.DirectionalLight('#fff', 4); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 34, bottom: -120, near: 1, far: 330 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12; scene.add(sun, sun.target); sun.target.position.set(0, 4, -24);
const put = (g, m, to = scene, cast = true) => { const o = new T.Mesh(g, m); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; };

// ---- 材質 ----
const names = ['rock', 'rock_n', 'moss', 'bark', 'bark_n', 'plants', 'wing', 'sky_dawn', 'sky_noon', 'sky_dusk'], tex = {}; let got = 0;
await Promise.all(names.map(async n => {
  const t = tex[n] = await new T.TextureLoader().loadAsync('assets/' + n + '.webp'); progress(++got / names.length); t.anisotropy = quality > 1 ? 8 : 4;
  if (!n.includes('_n')) t.colorSpace = T.SRGBColorSpace; else t.colorSpace = T.NoColorSpace; if (n === 'sky_noon') t.colorSpace = T.SRGBColorSpace;
  if (!/plants|wing/.test(n)) t.wrapS = t.wrapT = T.RepeatWrapping; if (/sky/.test(n)) { t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
}));
// 平鋪雜訊，用在水面、泡沫與水簾
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
function noise(x, y, px = 1e6, py = 1e6) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (p, q) => hash2(mod(p, px), mod(q, py)); return mix(mix(h(i, j), h(i + 1, j), a), mix(h(i, j + 1), h(i + 1, j + 1), a), b); }
const hash3 = (x, y, z) => hash2(x + z * 57 | 0, y + z * 131 | 0);
function noise3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), c = s(z - k), f = q => mix(mix(hash3(i, j, q), hash3(i + 1, j, q), a), mix(hash3(i, j + 1, q), hash3(i + 1, j + 1, q), a), b); return mix(f(k), f(k + 1), c); }
const fbm3 = (x, y, z) => noise3(x, y, z) * .55 + noise3(x * 2.1, y * 2.1, z * 2.1) * .28 + noise3(x * 4.3, y * 4.3, z * 4.3) * .17;
const NS = 256, nd = new Uint8Array(NS * NS * 4), hf = new Float32Array(NS * NS); for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { let v = 0, a = .5; for (let o = 3; o < 7; o++) { const f = 2 ** o; v += (1 - Math.abs(noise(x / NS * f, y / NS * f + o * 9 * f, f, 1e6 - 1e6 % f) * 2 - 1)) * a; a *= .52; } hf[y * NS + x] = v; }
for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const h = (a, b) => hf[mod(b, NS) * NS + mod(a, NS)], q = (y * NS + x) * 4; nd[q] = 128 + sat2((h(x - 1, y) - h(x + 1, y)) * 620); nd[q + 1] = 128 + sat2((h(x, y - 1) - h(x, y + 1)) * 620); nd[q + 2] = sat(h(x, y)) * 255; nd[q + 3] = 255; }
function sat2(v) { return Math.max(-127, Math.min(127, v)); }
const nTex = new T.DataTexture(nd, NS, NS); nTex.wrapS = nTex.wrapT = T.RepeatWrapping; nTex.magFilter = T.LinearFilter; nTex.minFilter = T.LinearMipmapLinearFilter; nTex.generateMipmaps = true; nTex.anisotropy = 8; nTex.needsUpdate = true;

const tri = (k, ns, wet) => s => { // 三向投影：岩石不需要展開貼圖，也不會拉長變形
  s.vertexShader = 'attribute float aM; varying vec3 vP, vNo; varying float vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNo = normal; vM = aM;');
  s.fragmentShader = 'varying vec3 vP, vNo; varying float vM; uniform sampler2D tA, tN, tM; uniform mat3 normalMatrix; vec3 tw; float mossK;\nvec3 tr(sampler2D t, float s) { return texture2D(t, vP.zy * s).rgb * tw.x + texture2D(t, vP.xz * s).rgb * tw.y + texture2D(t, vP.xy * s).rgb * tw.z; }\n' + s.fragmentShader
    .replace('#include <map_fragment>', `tw = pow(abs(normalize(vNo)), vec3(5.)); tw /= tw.x + tw.y + tw.z; vec3 rk = tr(tA, ${k}); float big = tr(tA, ${k * .25}).g; rk = mix(vec3(dot(rk, vec3(.35, .5, .15))) * vec3(1., .985, .95), rk, .32) * (.75 + big * 1.9); vec3 ms = tr(tM, ${k * 1.5}); mossK = smoothstep(.42, .62, vM + (big - .45) * .9 + (ms.g - .2) * .5); diffuseColor.rgb = mix(rk, ms * 1.15, mossK);`)
    .replace('#include <normal_fragment_maps>', `vec3 na = texture2D(tN, vP.zy * ${k}).xyz * 2. - 1., nb = texture2D(tN, vP.xz * ${k}).xyz * 2. - 1., nc = texture2D(tN, vP.xy * ${k}).xyz * 2. - 1.; vec3 nl = texture2D(tN, vP.zy * ${k * .25}).xyz * 2. - 1.; normal = normalize(normalMatrix * (normalize(vNo) + ${ns} * (vec3(0., na.y, na.x) * tw.x + vec3(nb.x, 0., nb.y) * tw.y + vec3(nc.xy, 0.) * tw.z + vec3(0., nl.y, nl.x) * tw.x * .8)));`)
    .replace('#include <roughnessmap_fragment>', `float dry = ${wet ? 'smoothstep(.2, 2.6, vP.y + big * 1.5)' : '1.'}; float roughnessFactor = mix(.93, .3, (1. - dry) * (1. - mossK));\ndiffuseColor.rgb *= mix(.42, 1., dry);`);
};
const rockU = { tA: { value: tex.rock }, tN: { value: tex.rock_n }, tM: { value: tex.moss } };
const rockMat = wrap(new T.MeshStandardMaterial({ vertexColors: true, userData: { u: rockU } }), tri(.1, '1.25', true), 'rock'), stoneMat = wrap(new T.MeshStandardMaterial({ vertexColors: true, userData: { u: rockU } }), tri(.2, '1.1', false), 'stone');

// ---- 天空與四個時段 ----
const MOOD = [
  { fog: '#b9a893', sunC: '#ffd09a', glow: '#ffe0b0', i: 5.2, dir: [.42, .62, -1], env: .75, exp: 1.02, a: 0, night: 0, tint: '#fff1e0' },
  { fog: '#a9c4cf', sunC: '#fff3dc', glow: '#eef6f4', i: 6.2, dir: [.35, 1.25, -1], env: .8, exp: .92, a: 1, night: 0, tint: '#ffffff' },
  { fog: '#b48c84', sunC: '#ffae7c', glow: '#ffb274', i: 6, dir: [-.45, .6, -1], env: .95, exp: 1.12, a: 2, night: 0, tint: '#ffe6da' },
  { fog: '#30496b', sunC: '#b9d0ff', glow: '#7f9fcc', i: 5, dir: [-.3, 1, -1], env: 2.6, exp: 1.4, a: 2, night: 1, tint: '#4d638c' }
].map(m => ({ ...m, fog: C(m.fog), sunC: C(m.sunC), glow: C(m.glow), tint: C(m.tint), dir: V3(...m.dir).normalize() }));
const skies = [tex.sky_dawn, tex.sky_noon, tex.sky_dusk], skyU = { a: { value: skies[0] }, b: { value: skies[0] }, k: { value: 0 }, na: { value: 0 }, nb: { value: 0 }, ta: { value: C('#fff') }, tb: { value: C('#fff') }, rot: { value: .05 }, fogC: { value: C('#fff') }, moon: { value: V3(0, 1, 0) } };
const skyMat = new T.ShaderMaterial({ uniforms: skyU, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; uniform sampler2D a, b; uniform float k, na, nb, rot; uniform vec3 ta, tb, fogC, moon;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 one(sampler2D t, vec2 uv, vec3 tint, float n, vec3 q) { vec3 c = texture2D(t, uv).rgb; float l = dot(c, vec3(.3, .6, .1)); c = c * 1.15 + c * pow(l, 5.) * 7.; if (n > .5) { vec2 g = floor(vec2(atan(q.x, -q.z) * 190., q.y * 210.)); c = c * .22 + step(.9965, h(g)) * vec3(.8, .9, 1.2) * h(g + 3.) * smoothstep(.1, .5, q.y); float m = dot(q, moon); c += smoothstep(.9988, .9992, m) * vec3(5., 5.2, 5.6) / tint * .3 + pow(max(m, 0.), 260.) * .5; } return c * tint; }
void main() { vec3 q = normalize(d); vec2 uv = vec2(atan(q.x, -q.z) / 6.28318 + .5 + rot, clamp(asin(clamp(q.y, -1., 1.)) / 1.45 + .02, .03, .99)); vec3 c = mix(one(a, uv, ta, na, q), one(b, uv, tb, nb, q), k); c = mix(c, fogC * .5, smoothstep(.02, -.25, q.y)); gl_FragColor = vec4(c, 1.); }` });
const sky = new T.Mesh(new T.SphereGeometry(700, 32, 20), skyMat); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky);
const pm = new T.PMREMGenerator(gl), envScene = new T.Scene(), envSky = new T.Mesh(sky.geometry, skyMat); envScene.add(envSky);
const envs = MOOD.map(m => { skyU.a.value = skyU.b.value = skies[m.a]; skyU.na.value = skyU.nb.value = m.night; skyU.ta.value.copy(m.tint); skyU.tb.value.copy(m.tint); skyU.fogC.value.copy(m.fog); skyU.k.value = 0; skyU.moon.value.copy(m.dir); return pm.fromScene(envScene, .02, 1, 1000).texture; });

// ---- 峽谷岩壁：五段相接、無縫循環 ----
const LEN = 80, NV = 5, PER = LEN * NV, ROWS = [-3, -1.5, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 13.8, 14.5, 15.2, 16, 17, 18.5, 20, 21.5, 23, 24.5, 26, 27.3, 28.2, 29, 30, 31.5, 33, 35, 37, 38.5, 39.5, 40.5, 42, 45, 50];
const pn = (z, y, fz, fy, o) => { const n = Math.round(PER * fz); return noise(z / PER * n + o * n, y * fy + o * 31, n); };
function wallX(side, y, z) {
  const o = side > 0 ? 3 : 11, w = (pn(z, y, .05, .05, o) - .5) * 7;
  let x = 10.4 + Math.max(0, y) * .09 + smooth(13, 15.5, y + w) * 2.4 + smooth(26.5, 29.5, y + w) * 3.2 + smooth(38, 42, y + w * .6) * 9 + smooth(42, 50, y) * 16;
  const r = f => 1 - Math.abs(f * 2 - 1); x += (1 - r(pn(z, y, .0375, .035, o + 1))) * 4.2; x += (1 - r(pn(z, y, .1, .05, o + 2))) * 2.2; x += (pn(z, y, .25, .12, o + 3) - .5) * 1.5; x += (pn(z, y, .55, .5, o + 4) - .5) * .75;
  const st = y * .8 + w * .4, f = st - Math.floor(st); return Math.max(9.5, x + (smooth(.55, 1, f) - f) * .55);
}
function strip(side, n) {
  const NZ = quality > 1 ? 72 : 48, R = ROWS.length, pos = [], nor = [], col = [], moss = [], idx = [], spots = [];
  for (let j = 0; j < R; j++) for (let i = 0; i <= NZ; i++) {
    const y = ROWS[j], z = n * LEN + i / NZ * LEN, x = wallX(side, y, z), e = .45, dy = (wallX(side, y + e, z) - wallX(side, y - e, z)) / (2 * e), dz = (wallX(side, y, z + e) - wallX(side, y, z - e)) / (2 * e), N = V3(-side, dy, -dz).normalize(); // 往前是 -z
    let ao = 0; for (const [a, b] of [[2, 0], [-2, 0], [0, 2.4], [0, -2.4], [3.4, 3], [-3.4, -3]]) ao += wallX(side, y + a, z + b); ao = sat(1 - (x - ao / 6) * .52); ao = .34 + .66 * Math.min(1, ao);
    const band = pn(z, y + (pn(z, y, .05, .08, 7) - .5) * 8, .0125, .33, side + 5), lite = band > .5 ? mix(1, 1.42, smooth(.5, .72, band)) : mix(.6, 1, smooth(.24, .5, band)), warm = pn(z, y, .05, .2, 21);
    pos.push(side * x, y, -(i / NZ) * LEN); nor.push(N.x, N.y, N.z); col.push(ao * lite * mix(.94, 1.08, warm), ao * lite, ao * lite * mix(1.05, .9, warm));
    const m = sat((N.y - .1) * 1.5) * .62 + (pn(z, y, .075, .09, 15) - .42) * 1.1 + smooth(34, 41, y) * .6 - smooth(3, 0, y) * .7; moss.push(m);
    if (j && j < R - 1 && i < NZ) spots.push({ x: side * x, y, z: -(i / NZ) * LEN, up: N.y, m });
    if (j < R - 1 && i < NZ) { const a = j * (NZ + 1) + i, b = a + 1, c = a + NZ + 1, d = c + 1; side < 0 ? idx.push(a, b, d, a, d, c) : idx.push(a, d, b, a, c, d); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(moss, 1)); g.setIndex(idx);
  // 植物：依坡度長在岩棚上
  const P = plantBuilder(), rn = k => hash2(k * 7 + n * 991, side * 13 + 77);
  spots.forEach((s, k) => { const r = rn(k), q = rn(k + 5e4); if (s.y > 37 && s.y < 47 && r < .16) P.add(r < .06 ? 1 : 0, s.x + side * 1.5, s.y - .6, s.z, 7 + q * 7, q * 3); else if (s.up > .42 && s.y > 3 && r < .2) P.add(r < .025 && s.y > 12 ? (q > .5 ? 0 : 1) : 2, s.x, s.y - .15, s.z, r < .025 ? 4 + q * 3.5 : 1.2 + q * 1.9, q * 3); else if (s.up < -.02 && s.y > 9 && r < .035) P.add(3, s.x - side * .3, s.y + .2, s.z, 2 + q * 3.5, 0); else if (s.m > .35 && s.y > 5 && r < .05) P.add(2, s.x, s.y - .3, s.z, .9 + q * 1.5, q * 3); });
  return { g, p: P.done() };
}
function plantBuilder() { // kind：0 松樹 1 闊葉樹 2 蕨 3 垂枝
  const pos = [], uv = [], nor = [], sw = [], idx = [];
  return {
    add(kind, x, y, z, s, a) {
      const u0 = kind % 2 * .5, v0 = kind < 2 ? .5 : 0, hang = kind === 3;
      for (const t of hang ? [0] : [a, a + 1.6]) { const c = Math.cos(t) * s / 2, d = Math.sin(t) * s / 2, b = pos.length / 3; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x + c * i, y + (hang ? j - 1 : j) * s, z + d * i); uv.push(u0 + .003 + (i + 1) / 2 * .494, v0 + .003 + j * .494); nor.push(-Math.sign(x) * .45, .8, .4); sw.push((hang ? 1 - j : j) * s * .035); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    },
    done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(sw, 1)); g.setIndex(idx); return g; }
  };
}
const plantMat = wrap(new T.MeshStandardMaterial({ map: tex.plants, alphaTest: .4, side: T.DoubleSide, roughness: .9 }), s => { s.vertexShader = 'attribute float aW; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += sin(uT * 2.3 + position.z * .7 + position.y) * aW; transformed.z += cos(uT * 1.7 + position.x) * aW;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * directLight.color * .10;\n#include <opaque_fragment>'); });
plantMat.shadowSide = T.DoubleSide;
const strips = []; for (let n = 0; n < NV; n++) { strips.push([strip(-1, n), strip(1, n)]); await new Promise(r => setTimeout(r)); }
const walls = Array.from({ length: 5 }, () => { const g = new T.Group(); g.userData.n = -1; for (let i = 0; i < 2; i++) { put(strips[0][i].g, rockMat, g); put(strips[0][i].p, plantMat, g); } scene.add(g); return g; });

// ---- 溪水 ----
const waterMat = wrap(new T.MeshStandardMaterial({ color: '#2f6f6b', roughness: .1, metalness: 0, userData: { u: { tW: { value: nTex } } } }), s => {
  s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
  s.fragmentShader = 'varying vec3 vP; uniform sampler2D tW; uniform float uT, uD; uniform mat3 normalMatrix; float foam;\n' + s.fragmentShader
    .replace('#include <map_fragment>', 'vec2 wp = vec2(vP.x, vP.z - uD); float e = smoothstep(7.5, 13., abs(vP.x)), st = texture2D(tW, wp * vec2(.075, .018) - vec2(0., uT * .16)).b, fn = texture2D(tW, wp * vec2(.21, .07) - vec2(0., uT * .3)).b; foam = smoothstep(.78, 1.12, st * .62 + fn * .55 + e * .2); diffuseColor.rgb = mix(mix(vec3(.018, .085, .08), vec3(.075, .21, .18), e * .8 + st * .3), vec3(.72, .79, .77), foam * .85);')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.09, .8, foam);')
    .replace('#include <normal_fragment_maps>', 'vec2 n1 = texture2D(tW, wp * vec2(.09, .05) - vec2(.02, .22) * uT).rg - .5, n2 = texture2D(tW, wp * vec2(.23, .15) - vec2(-.03, .5) * uT).rg - .5; float fd = 1. / (1. + vFogDepth * .02); normal = normalize(normalMatrix * normalize(vec3((n1.x + n2.x) * .62 * fd, 1., (n1.y + n2.y) * .62 * fd)));'); });
const water = put(new T.PlaneGeometry(34, 420, 8, 60).rotateX(-Math.PI / 2), waterMat, scene, false); water.position.set(0, -.5, -190);

// ---- 障礙物模型 ----
function shape(g, move, tint = 1, mossy = .5) { // 用 3D 雜訊把基本形狀變成天然岩石
  g = g.index ? g : g; const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), m = new Float32Array(n), v = V3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); const k = move(v); p.setXYZ(i, v.x, v.y, v.z); const c = tint * mix(.62, 1.22, k); col.set([c * 1.02, c, c * .97], i * 3); } g.computeVertexNormals();
  if (g.userData.seam) g.userData.seam(g); const q = g.attributes.normal; for (let i = 0; i < n; i++) m[i] = (q.getY(i) - .15) * .8 + (noise3(p.getX(i) * .5, p.getY(i) * .5, p.getZ(i) * .5) - .5) * 1.1 + mossy - .5; g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('aM', new T.BufferAttribute(m, 1)); return g;
}
const seamX = w => g => { const q = g.attributes.normal; for (let j = 0; j < q.count / (w + 1); j++) { const a = j * (w + 1), b = a + w, v = V3(q.getX(a) + q.getX(b), q.getY(a) + q.getY(b), q.getZ(a) + q.getZ(b)).normalize(); q.setXYZ(a, v.x, v.y, v.z); q.setXYZ(b, v.x, v.y, v.z); } };
const PIL = [0, 1, 2].map(k => { const g = new T.CylinderGeometry(1, 1, 27, 36, 54, true); g.userData.seam = seamX(36); return shape(g, v => { const a = Math.atan2(v.z, v.x), f = fbm3(v.x * 1.3 + k * 9, v.y * .22, v.z * 1.3 + k), d = fbm3(v.x * 2.6, v.y * .9 + k * 5, v.z * 2.6), y = v.y + 13.5, r = (.8 + f * .34 + (d - .5) * .28) * (1 + .5 * Math.exp(-y * .55)) * (y > 23 ? 1 - smooth(23, 27, y) * .55 : 1), st = y * .9 + f * 2, q = st - Math.floor(st); v.x = Math.cos(a) * (r - q * .06); v.z = Math.sin(a) * (r - q * .06); v.y += (d - .5) * .4 + 12; return d * .6 + f * .5; }); });
const BOU = [0, 1, 2].map(k => { const g = new T.SphereGeometry(1, 30, 22); g.userData.seam = seamX(30); return shape(g, v => { const f = fbm3(v.x * 1.4 + k * 7, v.y * 1.4, v.z * 1.4), d = fbm3(v.x * 3.4, v.y * 3.4 + k * 3, v.z * 3.4), r = .74 + f * .42 + (d - .5) * .22; v.multiplyScalar(r); for (const [a, b, c, l] of [[.6, .5, .62, .74], [-.7, .3, .64, .76], [.1, -.8, .59, .73], [-.2, .75, -.63, .77], [.8, -.2, -.56, .78]]) { const q = v.x * a + v.y * b + v.z * c; if (q > l) { v.x -= a * (q - l); v.y -= b * (q - l); v.z -= c * (q - l); } } return d * .7 + f * .4; }, .8, .3); });
const CLIFF = [-1, 1].map(side => { const g = new T.SphereGeometry(1, 56, 44); g.userData.seam = seamX(56); return shape(g, v => { const e = (a, p) => Math.sign(a) * Math.abs(a) ** p; let x = e(v.x, .45) * 8, y = e(v.y, .5) * 14.5, z = e(v.z, .7) * 3.4; const f = fbm3(x * .25 + 40, y * .22, z * .3 + side * 3), d = fbm3(x * .8, y * .75, z * .8 + 20), st = y * .5 + f * 3, q = st - Math.floor(st), inn = Math.max(0, -x * side) / 8; x += side * ((1 - f) * 2.6 + q * .5 + (1 - d) * .7) * inn; z *= .62 + f * .6 + (d - .5) * .3; y += (f - .5) * 2.5; v.set(x + side * 7.6, y + 6.5, z); return d * .7 + f * .4 - q * .15; }, 1, .55); });
const barkMat = wrap(new T.MeshStandardMaterial({ map: tex.bark, normalMap: tex.bark_n, normalScale: new T.Vector2(1.6, 1.6), roughness: .95, vertexColors: true, userData: { u: { tM: { value: tex.moss } } } }), s => { s.vertexShader = 'varying vec3 vP; varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vUp = normal.y;'); s.fragmentShader = 'varying vec3 vP; varying float vUp; uniform sampler2D tM;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec3 ms = texture2D(tM, vP.xz * .3).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, ms * 1.2, smoothstep(.25, .75, vUp + (ms.g - .2) * 2.));'); });
const LOGS = [0, 1].map(k => { const g = new T.CylinderGeometry(1, 1, 32, 26, 60, true); const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), f = fbm3(x * .9 + k * 8, y * .3, z * .9), r = .8 + f * .3 + Math.max(0, noise3(x * 1.2, y * .5 + k * 9, z * 1.2) - .72) * 1.4, bend = Math.sin(y * .16 + k) * .18; p.setXYZ(i, y, Math.cos(a) * r + bend, Math.sin(a) * r); uv.setXY(i, uv.getX(i) * 2, y * .13); const c = .5 + f * .75; col.set([c, c, c], i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); const ix = g.index.array; const n = g.attributes.normal; let dot = 0; for (let i = 0; i < p.count; i += 7) dot += n.getY(i) * (p.getY(i)) + n.getZ(i) * p.getZ(i); if (dot < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); } seamX(26)(g); return g; });
const LOGP = [0, 1].map(k => { const P = plantBuilder(); for (let i = 0; i < 15; i++) { const x = -9 + i * 1.3 + hash2(i, k) * .8; hash2(i, k + 5) > .5 ? P.add(3, x, -.3, .5, .9 + hash2(i, 9) * 1.3, 0) : P.add(2, x, .75, 0, .8 + hash2(i, 3) * .9, hash2(i, 4) * 3); } return P.done(); });
const HOLE = 3.5, ARCH = [0, 1, 2].map(k => { // 有洞的天然岩門，洞在原點；外圍夠大，移到哪裡都會插進岩壁
  const A = 96, S = 30, g = new T.PlaneGeometry(1, 1, A, S), W = 21; let i = -1; g.userData.seam = seamX(A);
  return shape(g, v => {
    i++; const a = (i % (A + 1)) / A * Math.PI * 2, t = Math.floor(i / (A + 1)) / S, c = Math.cos(a), q = Math.sin(a), f0 = t * 2 - 1, face = Math.abs(f0), out = smooth(.16, 1, face), rim = HOLE + noise3(c * 1.6 + k * 5, q * 1.6 + 9, 3) * .5 + .02;
    let lim = 1e9; if (Math.abs(c) > .001) lim = W / Math.abs(c); if (Math.abs(q) > .001) lim = Math.min(lim, (q > 0 ? 10 + noise3(c * 5 + 20, k, 1) * 5 : 15) / Math.abs(q));
    const m = mix(rim, lim, out ** 1.5), x = c * m, y = q * m, f = fbm3(x * .32 + 29 + k * 7, y * .3 + 20, f0 * 2 + 5), d = fbm3(x * .95 + 50, y * .9 + 40, f0 * 4 + 9), th = 1.1 * smooth(0, .3, face) + (f - .35) * 2.1 * smooth(.1, .6, face) + (d - .5) * .7 * smooth(.05, .3, face);
    v.set(x, y, Math.sign(f0) * Math.max(.05, th)); return d * .7 + f * .4;
  }, 1.05, .5);
});
const rows = new Map(), group = () => { const g = new T.Group(); scene.add(g); return g; };
const splash = (g, x, w) => { const m = put(splashG, splashMat, g, false); m.position.set(x, -.3, 1.6); m.scale.set(w, 1, Math.min(11, w)); m.renderOrder = 1; }; // 石頭入水處的白沫
function buildRow(w) {
  const g = group(); w.shapes.forEach((o, i) => { const k = (w.id + i) % 6; let m;
    if (o.k === 'pillar') { m = put(PIL[k % 3], rockMat, g); m.position.set(o.x, 0, 0); m.scale.set(o.r, 1, o.r); m.rotation.y = k * 2; splash(g, o.x, o.r * 5); }
    if (o.k === 'log') { m = put(LOGS[k % 2], barkMat, g); m.position.set(0, o.y, 0); m.scale.set(1, o.r, o.r); m.rotation.x = k; m.rotation.x = 0; const p = put(LOGP[k % 2], plantMat, g); p.position.set(0, o.y, 0); }
    if (o.k === 'rock') { m = put(BOU[k % 3], stoneMat, g); m.scale.setScalar(o.r * 1.06); m.userData.o = o; }
    if (o.k === 'cliff') { m = put(CLIFF[o.side < 0 ? 0 : 1], rockMat, g); m.position.x = o.x; splash(g, o.x + o.side * 3, 13); }
    if (o.k === 'gate') { m = put(ARCH[k % 3], rockMat, g); m.position.set(o.x, o.y, 0); m.scale.set(o.r / HOLE, o.r / HOLE, 1); } }); rows.set(w, g);
}
const dropRow = w => { const g = rows.get(w); if (!g) return; scene.remove(g); rows.delete(w); };

// ---- 模型：白面鼯鼠（多層毛）、熊鷹 ----
const dec = (b, A) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new A(u.buffer); };
function model(m) { const g = new T.BufferGeometry(), p = dec(m.p, Int16Array), P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = p[i] / 32767 * m.s; const c = dec(m.c, Uint8Array), n = c.length / 4, col = new Float32Array(n * 3), fur = new Float32Array(n); for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) col[i * 3 + q] = c[i * 4 + q] / 255; fur[i] = c[i * 4 + 3] / 255; } g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(dec(m.n, Int8Array), 3, true)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('aF', new T.BufferAttribute(fur, 1)); g.setIndex(new T.BufferAttribute(dec(m.i, Uint16Array), 1)); return g; }
const sq = new T.Group(), sqGeo = model(MODELS.squirrel), SQ = { uTuck: { value: 0 }, uTail: { value: new T.Vector2() }, uRim: { value: C('#fff') } }; scene.add(sq);
const deform = 'transformed.x *= mix(1., .42, uTuck * smoothstep(.2, 1.2, abs(position.x))); transformed.z += uTuck * smoothstep(.35, 1.3, abs(position.x)) * (position.z < 0. ? .75 : .35); transformed.y += sin(uT * 31. + position.z * 7. + sign(position.x)) * .045 * smoothstep(.45, 1.05, abs(position.x)) * smoothstep(-.85, -.3, position.z) * smoothstep(1.05, .5, position.z); transformed.y += abs(position.x) * abs(position.x) * .06; float tl = max(0., position.z - .95); transformed.xy *= mix(1., .56, smoothstep(0., .7, tl)); transformed.z -= tl * .12; transformed.xy += uTail * tl * tl * .42; transformed.x += sin(uT * 6. - position.z * 2.2) * .035 * tl; transformed.y += sin(uT * 7.3 - position.z * 1.9) * .025 * tl;';
const furMat = shell => wrap(new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, userData: { u: SQ } }), s => {
  s.vertexShader = `attribute float aF; ${shell ? 'attribute float aS;' : ''} varying vec3 vR; varying float vS; uniform float uT, uTuck; uniform vec2 uTail;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvR = position; vS = ${shell ? 'aS' : '0.'}; transformed += normal * aF * vS * .2 + vec3(0., -.015, .13) * vS * vS * aF; ${deform}`);
  s.fragmentShader = 'varying vec3 vR; varying float vS; uniform vec3 uRim;\n' + s.fragmentShader
    .replace('#include <map_fragment>', shell ? 'vec3 fc = floor(vR * 46.), ff = fract(vR * 46.) - .5; float fh = fract(sin(dot(fc, vec3(12.99, 78.23, 37.72))) * 43758.55); if (fh < vS * .92 || dot(ff, ff) > .5 - vS * .36) discard; diffuseColor.rgb *= .8 + fh * .4;' : '')
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat gy = dot(diffuseColor.rgb, vec3(.4, .5, .1)); diffuseColor.rgb = mix(vec3(gy), diffuseColor.rgb, .74) * mix(.42, 1.12, vS);')
    .replace('#include <opaque_fragment>', `float rm = pow(1. - max(0., dot(normal, normalize(vViewPosition))), 3.); outgoingLight += uRim * diffuseColor.rgb * min(rm, .55) * ${shell ? '.7' : '.12'};\n#include <opaque_fragment>`);
}, shell ? 'shell' : 'skin');
const baseMat = furMat(false); baseMat.side = T.FrontSide; put(sqGeo, baseMat, sq);
// 手機用的省面版外形：把相近的頂點併在一起
const thin = (g, cell) => { const p = g.attributes.position, seen = new Map(), to = new Uint16Array(p.count), out = [], ix = g.index.array; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i) * 1.6, p.getZ(i)].map(v => Math.round(v / cell)).join() + (g.attributes.normal.getY(i) > 0 ? 'u' : 'd'); if (!seen.has(k)) seen.set(k, i); to[i] = seen.get(k); } for (let i = 0; i < ix.length; i += 3) { const a = to[ix[i]], b = to[ix[i + 1]], c = to[ix[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); } return out; };
const shellGeo = new T.InstancedBufferGeometry(); for (const k in sqGeo.attributes) shellGeo.setAttribute(k, sqGeo.attributes[k]); const furry = ix => { const f = sqGeo.attributes.aF, a = []; for (let i = 0; i < ix.length; i += 3) if (f.getX(ix[i]) > .1) a.push(ix[i], ix[i + 1], ix[i + 2]); return new T.BufferAttribute(new Uint16Array(a), 1); }, IDX = [furry(thin(sqGeo, .085)), furry(sqGeo.index.array)];
const setShells = (n, full) => { shellGeo.setIndex(IDX[full ? 1 : 0]); shellGeo.setAttribute('aS', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => (i + 1) / n)), 1)); shellGeo.instanceCount = n; }; const shellMesh = put(shellGeo, furMat(true), sq, false); shellMesh.receiveShadow = true;
const hawk = new T.Group(); hawk.visible = false; scene.add(hawk); put(model(MODELS.hawk), wrap(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, fog: false }), null, 'hawk'), hawk);
const wingMat = wrap(new T.MeshStandardMaterial({ map: tex.wing, fog: false, alphaTest: .5, side: T.DoubleSide, roughness: .85 })), wings = [-1, 1].map(side => { const g = new T.PlaneGeometry(1, 1, 14, 5), u = g.attributes.uv; const o = put(g, wingMat, hawk); o.userData = { side, u }; return o; });
function flap(ph, fold) { for (const o of wings) { const g = o.geometry, p = g.attributes.position, { side, u } = o.userData; for (let i = 0; i < p.count; i++) { const a = u.getX(i), b = u.getY(i), out = a * 2.55 * (1 - fold * .5), lift = Math.sin(ph) * .55; p.setXYZ(i, side * (.14 + out), .1 + a * lift + a * a * Math.sin(ph - .7) * .5 + (1 - b) * -.04 + Math.sin(b * 3.1) * .05, -.62 + (1 - b) * 1.35 - a * (1 - a) * .55 + fold * a * a * 1.7); } p.needsUpdate = true; g.computeVertexNormals(); } }

const mark = put(new T.RingGeometry(1.75, 1.9, 40), wrap(new T.MeshBasicMaterial({ color: new T.Color(1.5, .35, .16), transparent: true, opacity: .8, depthWrite: false, depthTest: false })), scene, false); mark.visible = false; mark.renderOrder = 4; // 熊鷹鎖定的位置

// ---- 霧氣、水花、塵土（柔邊貼圖）----
const pc = document.createElement('canvas'); pc.width = pc.height = 128; { const x = pc.getContext('2d'), im = x.createImageData(128, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const r = Math.hypot(i - 64, j - 64) / 64, n = noise(i / 18, j / 18) * .5 + noise(i / 8, j / 8 + 40) * .3 + .3; const q = (j * 128 + i) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = 255; im.data[q + 3] = 255 * sat((1 - r) * 1.6) ** 1.5 * sat(n * 1.3 - .25 * r); } x.putImageData(im, 0, 0); }
const inst = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; scene.add(o); return o; };
const puffTex = new T.CanvasTexture(pc), splashG = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), splashMat = wrap(new T.MeshBasicMaterial({ map: puffTex, transparent: true, opacity: .75, depthWrite: false }), s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(fogColor, uSunCol, .4) * 1.1; diffuseColor.a = smoothstep(.0, .6, diffuseColor.a);'); }), PUFF = 260, puffG = new T.PlaneGeometry(1, 1), puffA = new T.InstancedBufferAttribute(new Float32Array(PUFF), 1); puffG.setAttribute('aO', puffA);
const puffM = inst(puffG, wrap(new T.MeshBasicMaterial({ map: puffTex, transparent: true, depthWrite: false }), s => { s.vertexShader = 'attribute float aO; varying float vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = aO;'); s.fragmentShader = 'varying float vO;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vO;'); }), PUFF); puffM.setColorAt(0, C('#fff')); puffM.renderOrder = 3;
const fallMat = wrap(new T.MeshBasicMaterial({ color: '#dfeef0', transparent: true, depthWrite: false, side: T.DoubleSide, userData: { u: { tW: { value: nTex } } } }), s => { s.vertexShader = 'varying vec2 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv;'); s.fragmentShader = 'varying vec2 vQ; uniform sampler2D tW; uniform float uT;\n' + s.fragmentShader.replace('#include <map_fragment>', 'float q1 = texture2D(tW, vec2(vQ.x * .9, vQ.y * .22 + uT * .55)).b, q2 = texture2D(tW, vec2(vQ.x * 2.3 + .3, vQ.y * .5 + uT * .95)).b, ed = smoothstep(.02, .3, vQ.x + (q1 - .6) * .5) * smoothstep(.98, .7, vQ.x - (q2 - .6) * .5); float w = q1 * .7 + q2 * .55; diffuseColor.a = ed * smoothstep(.5, 1.1, w) * .85; diffuseColor.rgb *= uSunCol * (.45 + w * .6);'); });
const fallGeo = new T.PlaneGeometry(1, 1, 6, 24); { const p = fallGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (.5 - p.getY(i)) * .9); }
const zonesM = new Map(), SHELF = [-1, 1].map(side => { const g = new T.SphereGeometry(1, 40, 24); g.userData.seam = seamX(40); return shape(g, v => { const e = a => Math.sign(a) * Math.abs(a) ** .6; let x = e(v.x) * 7, y = e(v.y) * 2.1, z = e(v.z) * 3; const f = fbm3(x * .4, y * .5 + 3, z * .4), d = fbm3(x, y, z); v.set((x * (.85 + f * .25)) + side * 8.2, y * (.7 + f * .7) + 19.6, z * (.8 + d * .4)); return d; }, .9, .7); });
const orb = inst(new T.IcosahedronGeometry(.17, 2), wrap(new T.MeshBasicMaterial({ color: new T.Color(7, 3.9, 1.1) })), 160), orbs = 160;
const debG = shape(new T.IcosahedronGeometry(1, 1), v => { const f = noise3(v.x * 2, v.y * 2, v.z * 2); v.multiplyScalar(.6 + f * .8); return f; }, .85, .1), debM = inst(debG, stoneMat, 130); debM.castShadow = true;
const windM = inst(new T.BoxGeometry(.018, .018, 1), wrap(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .2, depthWrite: false })), 70), wind = Array.from({ length: 70 }, (_, i) => ({ x: (hash2(i, 1) - .5) * 24, y: hash2(i, 2) * 18, z: -hash2(i, 3) * 130 }));
let deb = [], puffs = []; const mist = Array.from({ length: 34 }, (_, i) => ({ x: (hash2(i, 5) - .5) * 20, y: .5 + hash2(i, 6) * 2.2, z: -hash2(i, 7) * 170, s: 7 + hash2(i, 8) * 9 }));
const puff = (x, y, z, vx, vy, vz, s, o, t, c = '#ffffff') => { if (puffs.length < 150) puffs.push({ x, y, z, vx, vy, vz, s, o, t, l: t, c: C(c) }); };

// ---- 後製：光暈、光束、動態模糊、調色 ----
const RT = (samples = 0, depthBuffer = false) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples, depthBuffer }); let main = null; const b1 = RT(), b2 = RT(), ray = RT();
const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadG = new T.PlaneGeometry(2, 2), quad = new T.Mesh(quadG), quadS = new T.Scene(); quadS.add(quad); quad.frustumCulled = false;
const pass = (u, f) => new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + f });
const bright = pass({ t: { value: null }, px: { value: new T.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = -1; i < 2; i += 2) for (int j = -1; j < 2; j += 2) c += min(texture2D(t, v + vec2(i, j) * px).rgb, vec3(12.)); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.95, 2.2, l), 1.); }');
const blur = pass({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, v).rgb * .16; float w[5]; w[0] = .15; w[1] = .12; w[2] = .08; w[3] = .045; w[4] = .025; for (int i = 0; i < 5; i++) { vec2 o = d * (float(i) * 1.7 + 1.); c += (texture2D(t, v + o).rgb + texture2D(t, v - o).rgb) * w[i]; } gl_FragColor = vec4(c, 1.); }');
const rays = pass({ t: { value: null }, s: { value: new T.Vector2() }, k: { value: 1 } }, 'uniform sampler2D t; uniform vec2 s; uniform float k; void main() { vec2 d = (s - v) / 22.; vec2 p = v + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5); vec3 c = vec3(0.); float w = 1.; for (int i = 0; i < 22; i++) { c += min(texture2D(t, p).rgb, vec3(3.)) * w; w *= .95; p += d; } gl_FragColor = vec4(c / 22. * k, 1.); }');
const comp = pass({ t: { value: null }, b: { value: null }, r: { value: null }, n: { value: nTex }, c: { value: new T.Vector2(.5, .5) }, sp: { value: 0 }, e: { value: 1 }, wet: { value: 0 }, foc: { value: 0 }, hot: { value: 0 }, tm: { value: 0 }, asp: { value: 1 } }, `uniform sampler2D t, b, r, n; uniform vec2 c; uniform float sp, e, wet, foc, hot, tm, asp;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() { vec2 uv = v; if (wet > .01) { vec2 w = texture2D(n, v * vec2(asp, 1.) * .22 + vec2(0., tm * .1)).rg - .5; uv += w * wet * .06; } vec2 d = uv - c; float q = length(d * vec2(asp, 1.)), m = sp * smoothstep(.16, .75, q); float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23)) + tm) * 43758.5); vec3 o = vec3(0.); for (int i = 0; i < 10; i++) { float k = 1. - m * (float(i) + j) / 10.; o += texture2D(t, c + d * k).rgb; } o /= 10.; if (hot > .01) o.r = mix(o.r, texture2D(t, c + d * (1. - .02 * hot)).r, .6);
o += texture2D(b, uv).rgb * .42 + texture2D(r, uv).rgb; o *= e; float vg = smoothstep(1.05, .3, length(v - .5) * (1. + foc * .35)); o *= mix(.62, 1., vg); o = aces(o * .72); float l = dot(o, vec3(.3, .6, .1)); o = mix(vec3(l), o, 1.08 - foc * .5); o = mix(o, o * vec3(.86, .98, 1.14), foc); o = o * (1. - .06) + smoothstep(0., 1., o) * .06; o += (j - .5) * .012; gl_FragColor = vec4(pow(o, vec3(1. / 2.2)), 1.); }`);
const run = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(quadS, quadCam); };

// ---- 尺寸與畫質 ----
let size = [1, 1], ratio = 1; const px = [1, 1];
function setQuality(q) { quality = q; ratio = [1, 1.3, 1.75][q]; const s = [0, 1024, 2048][q]; gl.shadowMap.enabled = q > 0; sun.castShadow = q > 0; if (s && sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } setShells([5, 8, 16][q], q > 1); if (main) main.dispose(); main = RT([0, 2, 4][q], true); scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) o.material.needsUpdate = true; }); fit(); }
const scaleDown = () => { if (ratio < .75) return false; ratio *= .85; fit(); return true; };
function fit() { const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, ratio); size = [r.width, r.height]; gl.setPixelRatio(d); gl.setSize(r.width, r.height, false); const w = px[0] = Math.max(2, Math.round(r.width * d)), h = px[1] = Math.max(2, Math.round(r.height * d)); main.setSize(w, h); for (const t of [b1, b2, ray]) t.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); cam.aspect = w / h; bright.uniforms.px.value.set(1 / w, 1 / h); comp.uniforms.asp.value = w / h; }

// ---- 每一格畫面 ----
const S = { roll: 0, fov: 60, x: 0, y: 8, shake: 0, wet: 0, tail: new T.Vector2(), clock: 0, foc: 0, hot: 0 }, mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler(), one = V3(1, 1, 1), v1 = V3(), v2 = V3(), sunDir = V3();
const trails = [-1, 1].map(side => { const N = 12, g = new T.BufferGeometry(), p = new Float32Array(N * 6), a = new Float32Array(N * 2), idx = []; for (let i = 0; i < N; i++) { a[i * 2] = a[i * 2 + 1] = (1 - i / (N - 1)) ** 2; if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aO', new T.BufferAttribute(a, 1)); g.setIndex(idx); const m = wrap(new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false }), s => { s.vertexShader = 'attribute float aO; varying float vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = aO;'); s.fragmentShader = 'varying float vO;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= vO;'); }); return { side, N, p, g, m: put(g, m, scene, false), pts: [] }; });
function mood(d) {
  const u = d / 1300, i = Math.floor(u), f = smooth(.72, 1, u - i), a = MOOD[i % 4], b = MOOD[(i + 1) % 4];
  scene.fog.color.lerpColors(a.fog, b.fog, f); sun.color.lerpColors(a.sunC, b.sunC, f); U.uSunCol.value.lerpColors(a.glow, b.glow, f); sun.intensity = mix(a.i, b.i, f) * 1.15; sunDir.lerpVectors(a.dir, b.dir, f).normalize(); sun.position.copy(sun.target.position).addScaledVector(sunDir, 190);
  scene.environment = envs[(f > .5 ? i + 1 : i) % 4]; const e = mix(a.env, b.env, f); for (const m of [rockMat, stoneMat, plantMat, barkMat, waterMat, baseMat, shellMesh.material, wingMat]) m.envMapIntensity = m === waterMat ? e * 1.25 : e; comp.uniforms.e.value = mix(a.exp, b.exp, f);
  skyU.a.value = skies[a.a]; skyU.b.value = skies[b.a]; skyU.k.value = f; skyU.na.value = a.night; skyU.nb.value = b.night; skyU.ta.value.copy(a.tint); skyU.tb.value.copy(b.tint); skyU.fogC.value.copy(scene.fog.color); skyU.moon.value.copy(MOOD[3].dir); SQ.uRim.value.copy(sun.color).multiplyScalar(sun.intensity * .55);
}
function draw(s, dt, raw, o) { // o：{ dead, demo, calm }
  const t = S.clock += dt, d = s.dist, slow = s.focus > 0 ? .45 : 1, move = s.speed * slow * dt, still = o.calm ? 0 : 1; U.uT.value = t; U.uD.value = d; mood(d);
  const bx = (Math.sin(d * .0031) + Math.sin(d * .0071) * .6) * .00105, by = Math.sin(d * .0043) * .0003 - .00018;
  // 飛鼠姿勢：桶滾繞 z 軸、後空翻繞 x 軸、鑽頭衝刺連續自轉
  const drill = s.dash > 0 ? 1 : 0, rollA = s.roll > 0 ? -(1 - s.roll / .5) * Math.PI * 2 * s.rollDir : 0, fl = s.focus > 1.7 ? (2.6 - s.focus) / .9 : 1, flipA = fl < 1 ? smooth(0, 1, fl) * Math.PI * 2 : 0;
  SQ.uTuck.value = ease(SQ.uTuck.value, drill ? .95 : s.roll > 0 ? .55 : Math.max(0, -s.vy * .02), 12, dt); S.tail.set(ease(S.tail.x, Math.max(-.32, Math.min(.32, -s.vx * .02)), 6, dt), ease(S.tail.y, Math.max(-.3, Math.min(.26, -s.vy * .016)) - .04, 6, dt)); SQ.uTail.value.copy(S.tail);
  sq.position.set(s.x, s.y + (flipA ? Math.sin(fl * Math.PI) * 1.1 : 0), 0);
  if (o.dead > 0) { sq.rotation.set(t * 7, t * 4, t * 9); sq.position.y -= (1.1 - o.dead) ** 2 * 9; } else { sq.rotation.set(s.vy * .024 + flipA, -s.vx * .014, -s.vx * .036 + rollA + (drill ? -t * 17 : 0)); }
  sq.visible = !(s.grace > 0 && s.hurt && Math.floor(t * 14) % 2);
  for (const q of trails) { v1.set(q.side * 1.28, .1, .9).applyEuler(sq.rotation).add(sq.position); for (const p of q.pts) p.z += move * .28; q.pts.unshift(v1.clone()); if (q.pts.length > q.N) q.pts.pop(); for (let i = 0; i < q.N; i++) { const p = q.pts[Math.min(i, q.pts.length - 1)], w = .015 + i * .009; q.p.set([p.x - w, p.y, p.z, p.x + w, p.y + w, p.z], i * 6); } q.g.attributes.position.needsUpdate = true; q.m.material.opacity = Math.min(.5, Math.abs(s.vx) * .014 + Math.abs(s.vy) * .01 + drill * .4); }
  // 地形循環
  const base = Math.floor(d / LEN); walls.forEach((g, i) => { const n = base + mod(i - base, 5); g.position.z = d - (n - .3) * LEN; const near = g.position.z > -115; for (const c of g.children) c.castShadow = near; if (g.userData.n !== n) { g.userData.n = n; const a = strips[n % NV]; g.children[0].geometry = a[0].g; g.children[1].geometry = a[0].p; g.children[2].geometry = a[1].g; g.children[3].geometry = a[1].p; } });
  for (const w of s.rows) if (!rows.has(w) && !w.gone && w.d - d < 300) buildRow(w);
  for (const [w, g] of rows) { const a = w.d - d; if (a < -5 || !s.rows.includes(w)) { dropRow(w); continue; } g.position.z = -a; for (const m of g.children) { m.castShadow = a < 115 && m.material !== splashMat; if (!m.userData.o) continue; const q = m.userData.o; m.position.set(q.x, q.y + Math.max(0, a) * .16, 0); m.rotation.set(t * 2.1 + q.x, t * 1.3, q.y); if (a < 90 && Math.random() < dt * 9) puff(q.x, m.position.y + q.r, -a, 0, 1, 0, q.r * 1.6, .25, .7, '#b8aea0'); } }
  // 氣流與瀑布
  for (const z of s.zones) if (!zonesM.has(z)) { const g = group(); if (z.k === 'fall') { const side = Math.sign(z.x), m = put(fallGeo, fallMat, g, false); m.scale.set(z.w * 2, 21, 1); m.position.set(z.x, 9.4, .6); m.renderOrder = 2; const m2 = put(fallGeo, fallMat, g, false); m2.scale.set(z.w * 1.7, 21, 1.4); m2.position.set(z.x + .3, 9.4, -.5); m2.renderOrder = 1; put(SHELF[side < 0 ? 0 : 1], rockMat, g); } zonesM.set(z, g); }
  for (const [z, g] of zonesM) { const a = z.d - d; if (!s.zones.includes(z)) { scene.remove(g); zonesM.delete(z); continue; } g.position.z = -a; if (z.k === 'fall') g.visible = a > -4; if (a < 170 && a > -40) { if (z.k === 'updraft' && Math.random() < dt * 34) { const q = Math.random(); puff(z.x + (Math.random() - .5) * z.w * 1.7, 0, -a - q * z.len, (Math.random() - .5) * 2, 11 + Math.random() * 8, 0, 2.2 + Math.random() * 2.4, .3, 1.5, '#fff3d8'); } if (z.k === 'fall' && a > 0 && Math.random() < dt * 26) puff(z.x + (Math.random() - .5) * z.w * 2, .2, -a + 1, (Math.random() - .5) * 5, 2 + Math.random() * 3, 3, 3 + Math.random() * 3, .4, 1.1, '#eaf4f5'); } }
  if (s.y < 2.2 && Math.random() < dt * 50) puff(s.x + (Math.random() - .5) * 2, -.2, 1 + Math.random(), (Math.random() - .5) * 5, 3 + Math.random() * 3, -4, .8 + Math.random(), .5, .5, '#f0f8f8');
  // 熊鷹
  const h = s.hawk; hawk.visible = !!h && h.t > .3; if (hawk.visible) { const k = h.t - 2.2; if (k < 0) { const c = smooth(.3, 1.6, h.t); hawk.position.set(h.x * .6 + Math.sin(h.t * 2.2) * 4, 22 - c * 5.5, -105 + c * 63); hawk.rotation.set(.15, Math.PI, Math.sin(h.t * 2.2) * .35); flap(h.t * 11, 0); } else { const c = k / .5, e = c < 1 ? c * c : 1 + (c - 1) * 2; hawk.position.set(mix(h.x * .6, h.x, Math.min(1, e)), c < 1 ? mix(16.5, h.y + .6, e) : h.y + .6 + (c - 1) * 9, c < 1 ? mix(-42, -1, e) : -1 + (c - 1) * 46); hawk.rotation.set(c < 1 ? .5 * (1 - e) + .1 : -.4, Math.PI, 0); flap(c < 1 ? .9 : h.t * 12, c < .85 ? .75 : 0); } hawk.scale.setScalar(1.9); }
  mark.visible = !!h && !h.done && h.t > .5; if (mark.visible) { const k = Math.max(0, 2.2 - h.t); mark.position.set(h.x, h.y, -.5); mark.scale.setScalar(1.05 + k * .9 + Math.sin(t * 24) * .04); mark.material.opacity = h.locked ? 1 : .3 + (1.7 - k) * .25; }
  // 小物件
  let n = 0; for (const f of s.fruit) if (n < orbs && f.d > d - 1) orb.setMatrixAt(n++, mm.compose(v1.set(f.x, f.y + Math.sin(t * 4 + f.d) * .1, d - f.d), qq.identity(), one)); orb.count = n; orb.instanceMatrix.needsUpdate = true;
  deb = deb.filter(b => (b.t -= dt) > 0); deb.forEach((b, i) => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 24 * dt; b.z += (b.vz + s.speed * .7) * dt; b.r += b.w * dt; debM.setMatrixAt(i, mm.compose(v1.set(b.x, b.y, b.z), qq.setFromEuler(ee.set(b.r, b.r * .6, b.r * .3)), v2.set(b.s, b.s * .8, b.s))); }); debM.count = deb.length; debM.instanceMatrix.needsUpdate = true;
  n = 0; const pp = (x, y, z, k, a, c) => { puffM.setMatrixAt(n, mm.compose(v1.set(x, y, z), qq.setFromEuler(ee.set(0, 0, x * 3)), v2.set(k, k, 1))); puffA.setX(n, a); puffM.setColorAt(n++, c); }, mc = scene.fog.color.clone().lerp(U.uSunCol.value, .55);
  for (const m of mist) { m.z += move; m.x += dt * .6; if (m.z > 4) { m.z = -165; m.x = (Math.random() - .5) * 20; } pp(m.x, m.y, m.z, m.s, .17 * sat((-m.z - 6) / 30) * sat((165 + m.z) / 30), mc); }
  puffs = puffs.filter(p => (p.t -= dt) > 0); for (const p of puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += (p.vz) * dt + move; const l = p.t / p.l; if (p.z < 4 && n < PUFF) pp(p.x, p.y, p.z, p.s * (1.7 - l * .7), p.o * Math.min(1, l * 2) * Math.min(1, (1 - l) * 6 + .15) * sat((4 - p.z) / 6), p.c.clone().multiply(mc).multiplyScalar(1.25)); } puffM.count = n; puffM.instanceMatrix.needsUpdate = true; puffA.needsUpdate = true; puffM.instanceColor.needsUpdate = true;
  const fast = Math.max(0, (s.speed - 48) / 80); qq.identity(); wind.forEach((w, i) => { w.z += move * 1.4; if (w.z > 6) { w.z = -110 - Math.random() * 30; w.x = (Math.random() - .5) * 24; w.y = Math.random() * 18; } windM.setMatrixAt(i, mm.compose(v1.set(w.x, w.y, w.z), qq, v2.set(1, 1, 2 + fast * 13))); }); windM.count = 70; windM.instanceMatrix.needsUpdate = true; windM.material.opacity = Math.min(.3, .03 + fast * .3);
  // 鏡頭
  const tall = cam.aspect < 1, k = (S.shake = Math.max(0, S.shake - raw * 1.8)) ** 2 * .65 * still; S.x = ease(S.x, s.x * .76, 11, dt); S.y = ease(S.y, s.y * .8 + 2.75, 11, dt); S.roll = ease(S.roll, (-s.vx * .012 - bx * 85 + (s.roll > 0 ? rollA * .06 : 0)) * still, 7, dt); S.fov = ease(S.fov, (tall ? 74 : 60) + (Math.min(24, fast * 22) + drill * 10 - (s.focus > 0 ? 7 : 0)) * still, 5, raw);
  cam.position.set(S.x + (Math.random() - .5) * k, Math.max(.9, S.y + (Math.random() - .5) * k), (tall ? 7.6 : 6.1) + drill * .9); cam.lookAt(S.x * .97 + s.vx * .03, S.y - 1.75 + s.vy * .025, -16); cam.rotateZ(S.roll); cam.fov = S.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const c = Math.cos(-S.roll), q = Math.sin(-S.roll); U.uBend.value.set(bx * c - by * q, bx * q + by * c); sky.position.copy(cam.position);
  // 太陽在畫面上的位置
  v1.copy(sunDir); v1.y *= .62; v1.normalize().multiplyScalar(500).add(cam.position).project(cam); const sx = v1.x * .5 + .5 + bx * 90, sy = v1.y * .5 + .5; U.uSun.value.set(sx * px[0], sy * px[1], px[1]);
  gl.setRenderTarget(main); gl.render(scene, cam); bright.uniforms.t.value = main.texture; run(bright, b1);
  if (quality > 0) { rays.uniforms.t.value = b1.texture; rays.uniforms.s.value.set(sx, sy); rays.uniforms.k.value = .55; run(rays, ray); }
  for (const w of [1, 2.6]) { blur.uniforms.t.value = b1.texture; blur.uniforms.d.value.set(w * 4 / px[0], 0); run(blur, b2); blur.uniforms.t.value = b2.texture; blur.uniforms.d.value.set(0, w * 4 / px[1]); run(blur, b1); }
  S.wet = Math.max(0, S.wet - raw * 1.5); S.foc = ease(S.foc, s.focus > 0 ? 1 : 0, 6, raw); S.hot = ease(S.hot, drill, 6, raw); v1.copy(sq.position).project(cam); const cu = comp.uniforms; cu.t.value = main.texture; cu.b.value = b1.texture; cu.r.value = ray.texture; cu.c.value.set(v1.x * .5 + .5, v1.y * .5 + .5); cu.sp.value = still * Math.min(.17, .004 + fast * .06 + drill * .08) * (s.focus > 0 ? .3 : 1); cu.wet.value = S.wet; cu.foc.value = S.foc; cu.hot.value = S.hot; cu.tm.value = t % 60; run(comp, null);
}
function shatter(x, y, z, n, power) { for (let i = 0; i < n && deb.length < 130; i++) { const a = Math.random() * 6.3, v = Math.random() * power; deb.push({ x: x + Math.cos(a), y: y + Math.sin(a), z, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 4, vz: -Math.random() * power * 1.5, s: .07 + Math.random() ** 2 * .6, r: a, w: 4 + Math.random() * 10, t: 1.2 + Math.random() * .5 }); } for (let i = 0; i < 12; i++) puff(x + (Math.random() - .5) * 4, y + (Math.random() - .5) * 4, z, (Math.random() - .5) * 9, (Math.random() - .5) * 7, -s0(), 2.5 + Math.random() * 3, .6, .9, '#a79f94'); }
const s0 = () => 20 + Math.random() * 20;
function clear() { for (const w of [...rows.keys()]) dropRow(w); for (const [, g] of zonesM) scene.remove(g); zonesM.clear(); deb = []; puffs = []; trails.forEach(q => q.pts = []); S.wet = 0; hawk.visible = false; }
setQuality(quality); const ro = new ResizeObserver(fit); ro.observe(canvas);
// 先把每種物件畫過一次，著色器才不會在遊戲途中編譯而卡頓
const warm = s => { const o = { ...s, dash: 0, rows: [{ d: s.dist + 90, id: 0, shapes: [{ k: 'pillar', x: 0, r: 1 }, { k: 'log', y: 5, r: 1 }, { k: 'gate', x: 0, y: 7, r: 3 }, { k: 'cliff', side: 1, x: 3 }, { k: 'rock', x: 0, y: 5, r: 1 }] }], zones: [{ k: 'fall', d: s.dist + 60, len: 2, x: 4, w: 3 }], fruit: [{ d: s.dist + 30, x: 0, y: 5 }], hawk: { t: 2.4, x: 0, y: 7, locked: true } }; shatter(0, 5, -9, 5, 5); draw(o, .001, .001, { dead: 0, calm: true }); clear(); };
return { gl, draw, warm, shatter, puff, clear, dropRow, setQuality, scaleDown, S, get quality() { return quality; }, get size() { return size; } };
}
