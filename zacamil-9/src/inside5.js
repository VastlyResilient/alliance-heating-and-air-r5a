(function(){
/* inside/, round 5. Each unit: the real job photo, large, swept to the right; the taken-apart film plays with the scroll; plain points
   on the parts as they settle, one part explained at a time by cross-fade. Same eased scheduler as the home page: 0 draws at rest. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const sm = (t) => t * t * (3 - 2 * t);
const eio = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const TAU = .11;
const pinP = (sec, st) => { const span = sec.offsetHeight - st.offsetHeight; return span > 0 ? clamp(-sec.getBoundingClientRect().top / span) : 0; };
const setO = (el, v) => { const s = v.toFixed(3); if (el._o !== s) { el._o = s; el.style.opacity = s; } };
const setT = (el, v) => { if (el._t !== v) { el._t = v; el.style.transform = v; } };
const bump = (s, i) => 1 - sm(seg(Math.abs(s - i), .4, .6));
const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('[data-rv]').forEach((el) => rio.observe(el));

let FJ = {}; try { FJ = JSON.parse(($('#films-json') || {}).textContent || '{}') || {}; } catch (e) {}
let EXT = 'webp';
const webpP = Promise.resolve('webp'); // the NNN.jpg fallbacks are never requested
const net = navigator.connection || {};
let anyTick = () => {};
class Film {
  // contain = object films on the paper sweep (the whole unit stays in view); cover = scenes, and every phone window
  constructor(el, mode) { this.el = el; this.name = el.dataset.film; this.can = el.querySelector('canvas'); this.ctx = this.can.getContext('2d'); this.e = FJ[this.name] || null;
    this.mode = mode; this.frames = []; this.loaded = 0; this.hdn = 0; this.key = ''; this.p = 0; this.rect = null; el._film = this; this.draws = 0;
    if (this.e) { el.classList.add('has-film'); this.io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) this.load(); }, { rootMargin: '200% 0px 200% 0px' }); this.io.observe(el); } }
  size() { const W = this.el.clientWidth, Hh = this.el.clientHeight; if (!W || !Hh) return false; this.W = W; this.H = Hh; const dpr = Math.min(devicePixelRatio || 1, 3, 2560 / Math.max(W, Hh)); this.dpr = dpr; const cw = Math.round(W * dpr), ch = Math.round(Hh * dpr); if (cw !== this.can.width || ch !== this.can.height) { this.can.width = cw; this.can.height = ch; this.key = ''; } this.portrait = Hh > W * 1.05; return true; }
  async load() {
    if (this.started || !this.e || !this.size()) return; this.started = true; if (this.io) this.io.disconnect(); await webpP;
    const e = this.e, N = e.n, base = e.dir + (this.portrait ? e.m : e.d) + '/';
    const one = (i) => new Promise((res) => { if (this.frames[i]) return res(); const im = new Image(); im.decoding = 'async'; im.src = base + String(i).padStart(3, '0') + '.' + EXT;
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (!this.frames[i]) { this.frames[i] = im; this.loaded++; this.key = ''; anyTick(); } res(); }); im.onerror = () => res(); });
    await one(0); await one(N - 1);
    for (const st of [8, 4, 2, 1]) { const q = []; for (let i = 0; i < N; i += st) q.push(i); for (let k = 0; k < q.length; k += 6) await Promise.all(q.slice(k, k + 6).map(one)); }
    const fw = this.portrait ? 720 : 1280; if (!e.hd || EXT !== 'webp' || /[?&]hd=0\b/.test(location.search) || net.saveData || this.can.width < fw * 1.1) return;
    const hb = e.dir + (this.portrait ? e.mh : e.dh) + '/';
    const hd = (i) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.src = hb + String(i).padStart(3, '0') + '.webp';
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { this.frames[i] = im; this.hdn++; this.key = ''; anyTick(); res(); }); im.onerror = () => res(); });
    const q = []; const seen = new Set(); for (const st of [8, 4, 2, 1]) for (let i = 0; i < N; i += st) if (!seen.has(i)) { seen.add(i); q.push(i); }
    for (let k = 0; k < q.length; k += 4) await Promise.all(q.slice(k, k + 4).map(hd));
  }
  near(i) { const F = this.frames, N = this.e.n; if (F[i]) return F[i]; for (let d = 1; d < N; d++) { if (F[i - d]) return F[i - d]; if (F[i + d]) return F[i + d]; } return null; }
  geom(im) { const X = this.can.width, Y = this.can.height, iw = im.naturalWidth, ih = im.naturalHeight, cover = this.mode === 'cover' || this.portrait;
    const s = cover ? Math.max(X / iw, Y / ih) : Math.min(X / iw, Y / ih), w = iw * s, h = ih * s, cx = this.portrait ? .5 : (this.cx || .5);
    return { x: w > X ? clamp(X / 2 - cx * w, X - w, 0) : (X - w) / 2, y: (Y - h) / 2, w, h }; }
  set(p) {
    this.p = clamp(p); if (!this.e || !this.loaded) return;
    const N = this.e.n, f = this.p * (N - 1), bl = this.e.blend && f >= (this.e.blendFrom || 0), i0 = bl ? Math.floor(f) : Math.round(f), t = bl ? f - i0 : 0;
    const key = i0 + ':' + (t > .02 ? t.toFixed(2) : 0) + ':' + this.loaded + ':' + this.hdn + ':' + this.can.width + 'x' + this.can.height; if (key === this.key) return; this.key = key;
    const a = this.near(i0), b = t > .02 ? this.near(Math.min(N - 1, i0 + 1)) : null; if (!a) return;
    const c = this.ctx, g = this.geom(a); c.fillStyle = this.bg || '#EBE6E0'; c.fillRect(0, 0, this.can.width, this.can.height);
    c.globalAlpha = 1; c.drawImage(a, g.x, g.y, g.w, g.h); if (b && b !== a) { c.globalAlpha = t; c.drawImage(b, g.x, g.y, g.w, g.h); } c.globalAlpha = 1;
    this.rect = { x: g.x / this.dpr, y: g.y / this.dpr, w: g.w / this.dpr, h: g.h / this.dpr }; this.draws++;
    if (!this.el.classList.contains('ready')) { this.el.classList.add('ready');
      // the box takes the studio sweep's own colour from the frame's corner, so contain-fitted films have no visible edge
      try { const d = c.getImageData(Math.max(0, g.x) + 3, Math.max(0, g.y) + 3, 1, 1).data; this.bg = `rgb(${d[0]},${d[1]},${d[2]})`; this.el.style.background = this.bg; } catch (e) {} }
  }
}
const MO = []; let raf = 0, last = 0, forceAll = false;
function measure() { const vh = innerHeight; MO.forEach((m) => { const r = m.sec.getBoundingClientRect(); m.near = !(r.bottom < -vh * .6 || r.top > vh * 1.6); if (!m.near) return; m.t = pinP(m.sec, m.st); if (m.c == null || m.jump) { m.c = m.t; m.jump = false; } }); }
function frame(now) {
  raf = 0; const dt = last ? Math.min(.1, (now - last) / 1000) : .016; last = now; const k = 1 - Math.exp(-dt / TAU); let moving = false; const fa = forceAll; forceAll = false;
  MO.forEach((m) => { if (!m.near) return; const d = m.t - m.c; if (Math.abs(d) > 1e-4) { m.c += d * k; moving = true; } else m.c = m.t; if (m.c !== m.drawn || fa) { m.drawn = m.c; m.update(m.c); } });
  if (moving) raf = requestAnimationFrame(frame); else last = 0;
}
function tick() { measure(); if (!raf) raf = requestAnimationFrame(frame); }
anyTick = () => { forceAll = true; tick(); };

$$('.xp').forEach((sec) => {
  const st = sec.querySelector('.mstage'), box = sec.querySelector('.xbox'), fe = box.querySelector('.film'), f = new Film(fe, 'cover'); f.cx = +sec.dataset.cx || .5;
  const labs = $$('.xl', sec), ticks = $$('.xticks i', sec), pts = $$('.pt', sec), photo = sec.querySelector('.xphoto'), big = sec.querySelector('.xslot-big'), smb = sec.querySelector('.xslot-sm'), cap = sec.querySelector('.xcap');
  const poster = fe.querySelector('.fposter'), fend = fe.querySelector('.fend'), n = +sec.dataset.n || labs.length - 1;
  let R = { dx: 0, dy: 0, s: 1 }, on = -9;
  sec._layout = () => {
    f.size(); f.key = '';
    photo.style.transform = 'none';
    const sr = st.getBoundingClientRect(), b = big.getBoundingClientRect(), s = smb.getBoundingClientRect();
    photo.style.left = (b.left - sr.left) + 'px'; photo.style.top = (b.top - sr.top) + 'px'; photo.style.width = b.width + 'px'; photo.style.height = b.height + 'px';
    R = { dx: s.left - b.left, dy: s.top - b.top, s: s.width / b.width };
    const bw = box.clientWidth; pts.forEach((pt) => { const x = +pt.dataset.x; pt.classList.toggle('l', x > .62 && !f.portrait); });
  };
  MO.push({ sec, st, update(p) {
    // 1. the real job photo, large, is swept away to the right as the unit takes the stage
    const t = eio(seg(p, .025, .12)), s = 1 + (R.s - 1) * t;
    setT(photo, `translate(${(R.dx * t).toFixed(1)}px,${(R.dy * t).toFixed(1)}px) scale(${s.toFixed(4)})`); photo.style.borderRadius = (18 / s).toFixed(1) + 'px';
    setO(cap, seg(p, .11, .15)); setO(fe, seg(p, .04, .12));
    // 2. the unit comes apart with the scroll; the last stretch is slow, while its parts are explained
    const op = +sec.dataset.open || .7, fp = p < .5 ? op * sm(seg(p, .1, .5)) : op + (1 - op) * seg(p, .5, .96);
    if (f.e) f.set(fp); else if (fend) setO(fend, sm(seg(p, .18, .5)));
    // 3. one part at a time, by cross-fade with overlap: the intro, then each part
    const sI = seg(p, .4, .52) + seg(p, .52, .95) * Math.max(0, n - 1);
    labs.forEach((l, i) => { const w = bump(sI, i); setO(l, w); l.classList.toggle('vis', w > .02); });
    const k = Math.round(sI) - 1; if (k !== on) { on = k; ticks.forEach((x, i) => x.classList.toggle('on', i === k)); pts.forEach((pt) => pt.classList.toggle('on', +pt.dataset.k === k)); }
    // 4. plain points on the parts (positions are for the last frame; they show only as the parts settle)
    const pv = f.e && f.rect ? seg(p, .44, .54) : 0;
    pts.forEach((pt) => { let x = +pt.dataset.x, y = +pt.dataset.y;
      if (f.portrait) { const xm = pt.dataset.xm, ym = pt.dataset.ym; if (xm !== '' && ym !== '') { x = +xm; y = +ym; } else { const px = (f.e && f.e.px) ? f.e.px[1] : .5, cw = 9 / 16 * 9 / 16; x = (x - (1 - cw) * px) / cw; } }
      const vis = pv > 0 && x > .02 && x < .98; setO(pt, vis ? pv * (pt.classList.contains('on') ? 1 : .6) : 0);
      if (vis) setT(pt, `translate(${(f.rect.x + x * f.rect.w).toFixed(1)}px,${(f.rect.y + y * f.rect.h).toFixed(1)}px)`); });
  } });
});

$$('.gp').forEach((sec) => {
  const st = sec.querySelector('.mstage'), fe = sec.querySelector('.film'), f = new Film(fe, 'cover'), ls = $$('.gl', sec);
  const pan = sec.querySelector('.gpanel'); let lift = 0;
  // on phones the words start low (over the lawn) and rise to the top as the camera sinks, so the loops underground stay in view
  sec._layout = () => { f.size(); f.key = ''; pan.style.transform = 'none'; lift = f.portrait ? Math.max(0, pan.offsetTop - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 60) - 12) : 0; };
  MO.push({ sec, st, update(p) { if (f.e) f.set(seg(p, .02, .92)); const s = seg(p, .05, .9) * (ls.length - 1); ls.forEach((l, i) => setO(l, bump(s, i)));
    if (lift) setT(pan, `translate(0,${(-lift * sm(seg(p, .3, .5))).toFixed(1)}px)`); } });
});

function layout() { MO.forEach((m) => { m.sec._layout && m.sec._layout(); m.jump = true; m.drawn = null; }); forceAll = true; measure(); if (!raf) raf = requestAnimationFrame(frame); }
addEventListener('scroll', tick, { passive: true });
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 80); });
layout();
if (document.fonts) document.fonts.ready.then(layout);
addEventListener('load', layout);
window.__films = MO;
})();
