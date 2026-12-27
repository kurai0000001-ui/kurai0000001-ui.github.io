// 動作遊戲共用：畫布、固定步長迴圈、音效、暫停。
function arcade({ canvas, step, draw, onPause }) {
  const x = canvas.getContext('2d');
  let on = false, last = 0, acc = 0, W = 0, H = 0;
  const fit = () => {
    const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; canvas.width = W * d; canvas.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); draw(x, W, H);
  };
  const ro = new ResizeObserver(fit); ro.observe(canvas);
  function frame(now) {
    if (!on) return;
    acc += Math.min(.05, (now - last) / 1000); last = now;
    while (acc >= 1 / 120 && on) { step(1 / 120); acc -= 1 / 120; }
    draw(x, W, H);
    if (on) requestAnimationFrame(frame);
  }
  const api = {
    start() { if (on) return; on = true; acc = 0; last = performance.now(); requestAnimationFrame(frame); },
    stop() { on = false; }, get on() { return on; }, redraw() { draw(x, W, H); }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden && on) { api.stop(); onPause(); } });
  return api;
}
const sound = {
  on: true, ac: null,
  tone(from, to, sec, type = 'sine', vol = .15) {
    if (!this.on) return;
    try {
      const a = this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(); if (a.state === 'suspended') a.resume();
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + sec);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + sec); o.connect(g).connect(a.destination); o.start(); o.stop(t + sec);
    } catch (e) {}
  }
};
