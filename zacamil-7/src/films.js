
/* ---------- Scroll films: canvas frame sequences (never <video>), loaded coarse to fine, drawn only when the frame changes.
   Round 5: frame sets live in img/film5/ and are described in img/film5/FILMS.json. A film switches on by itself:
   the build lists what is on disk (window.__FILMS), and the page also reads FILMS.json when it loads, so a film that lands
   later is picked up without a rebuild once its first frame answers. Until then its still stands in.
   The playhead is eased: scroll sets a target frame and the drawn frame glides to it (time constant ~110 ms), so a wheel
   notch or a flick becomes a glide. Frames are blended only where FILMS.json says the camera is locked. ---------- */
const FMETA = window.__FILMS || {};
const FROOT = '{{FILMROOT}}';
const TAU = .11;
class Film {
  constructor(el, o = {}) {
    this.el = el; this.name = el.dataset.film; this.can = el.querySelector('canvas'); this.ctx = this.can.getContext('2d');
    this.blendFrom0 = o.blendFrom; this.anch = o.anch || [.5, .5]; this.anchM = o.anchM || [.5, .5];
    this.frames = []; this.loaded = 0; this.hd = 0; this.key = ''; this.state = 0; this.draws = 0; this.fi = 0; this.tgt = 0; this.gen = 0; this.anim = 0;
    this.setInfo(FMETA[this.name] || null);
    el._film = this;
  }
  setInfo(info) {
    this.info = info; this.N = info ? info.n : 0;
    const bf = info && (info.blend_from != null ? +info.blend_from : null);
    this.blendFrom = !info ? Infinity : bf != null ? bf : info.locked ? 0 : (this.blendFrom0 == null ? Infinity : this.blendFrom0);
    if (info) this.el.classList.add('wired');
  }
  get ok() { return !!this.info; }
  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 3, 2560 / Math.max(w, h)), cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (cw !== this.can.width || ch !== this.can.height) { this.can.width = cw; this.can.height = ch; this.key = ''; }
    const por = this.portrait(); if (this.state && por !== this.por) { this.stop(); this.start(); } else if (this.state) this.draw();
  }
  portrait() { return this.el.dataset.set === 'd' ? false : this.el.dataset.set === 'm' ? true : innerHeight > innerWidth; }
  start() {
    if (this.state || !this.info) return; this.state = 1; const I = this.info, gen = ++this.gen;
    this.por = this.portrait();   /* the set is picked by screen shape (skill rule): portrait screens get the 9:16 window */
    this.base = FROOT + (this.por && I.m ? I.m : I.d) + '/'; this.hdBase = this.por ? (I.mh && FROOT + I.mh + '/') : (I.dh && FROOT + I.dh + '/');
    this.frames = new Array(this.N); this.loaded = 0; this.hd = 0; this.size();
    const load = (i, base, hd) => new Promise((res) => {
      if (gen !== this.gen || (!hd && this.frames[i])) return res();
      const im = new Image(); im.decoding = 'async'; im.src = base + String(i).padStart(3, '0') + '.webp';
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (gen === this.gen) { this.frames[i] = im; hd ? this.hd++ : this.loaded++; if (Math.abs(i - this.fi) < 9) this.later(); } res(); });
      im.onerror = res;
    });
    (async () => {
      await load(Math.round(this.tgt), this.base); await load(0, this.base); await load(this.N - 1, this.base);
      for (const st of [8, 4, 2, 1]) { const q = []; for (let i = 0; i < this.N; i += st) q.push(i); for (let k = 0; k < q.length; k += 6) { if (gen !== this.gen) return; await Promise.all(q.slice(k, k + 6).map((i) => load(i, this.base))); } }
      const net = navigator.connection || {}, fw = this.por ? 720 : 1280, fh = this.por ? 1280 : 720;
      if (!this.hdBase || net.saveData || /(^|-)2g|3g/.test(net.effectiveType || '') || /[?&]hd=0\b/.test(location.search) || Math.max(this.can.width / fw, this.can.height / fh) <= 1.1) return;
      const seen = new Set(), q = [], add = (i) => { if (!seen.has(i)) { seen.add(i); q.push(i); } }; add(Math.round(this.fi));
      for (const st of [8, 4, 2, 1]) for (let i = 0; i < this.N; i += st) add(i);
      for (let k = 0; k < q.length; k += 4) { if (gen !== this.gen) return; await Promise.all(q.slice(k, k + 4).map((i) => load(i, this.hdBase, true))); }
    })();
  }
  stop() { this.gen++; this.state = 0; this.frames = []; this.loaded = 0; this.key = ''; }
  later() { if (this._q) return; this._q = true; requestAnimationFrame(() => { this._q = false; this.draw(); }); }
  near(i) { const f = this.frames; if (f[i]) return f[i]; for (let d = 1; d < this.N; d++) { if (f[i - d]) return f[i - d]; if (f[i + d]) return f[i + d]; } return null; }
  /* fp: 0..1 through the film, or pass a frame number with frame(). The drawn frame eases toward it. */
  set(fp) { this.frame(clamp(fp) * (this.N - 1)); }
  frame(fi, now) {
    const t = Math.min(Math.max(fi, 0), Math.max(0, this.N - 1)); this.tgt = t;
    if (now || !this.seen) { this.seen = true; this.fi = t; if (this.state) this.draw(); return; }
    if (Math.abs(t - this.fi) < .004) return;
    if (!this.anim) { this.last = performance.now(); this.anim = requestAnimationFrame((ts) => this.tick(ts)); }
  }
  tick(ts) {
    this.anim = 0; const dt = Math.min(.1, Math.max(0, (ts - this.last) / 1000)); this.last = ts;
    const d = this.tgt - this.fi; this.fi = Math.abs(d) < .01 ? this.tgt : this.fi + d * (1 - Math.exp(-dt / TAU));
    if (this.state) this.draw();
    if (this.fi !== this.tgt) this.anim = requestAnimationFrame((t2) => this.tick(t2));
  }
  draw() {
    if (!this.state || !this.can.width) return;
    const blend = this.fi >= this.blendFrom, i0 = blend ? Math.floor(this.fi) : Math.round(this.fi), t = blend ? this.fi - i0 : 0;
    const a = this.near(i0), b = t > .02 ? this.near(Math.min(this.N - 1, i0 + 1)) : null; if (!a) return;
    const key = i0 + '|' + t.toFixed(2) + '|' + this.loaded + '|' + this.hd + '|' + this.can.width; if (key === this.key) return; this.key = key; this.draws++;
    const c = this.ctx, A = this.por ? this.anchM : this.anch, cw = this.can.width, ch = this.can.height, fit = this.el.dataset.fit === 'contain' ? Math.min : Math.max;
    const put = (im, al) => { const s = fit(cw / im.naturalWidth, ch / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; c.globalAlpha = al; c.drawImage(im, (cw - w) * A[0], (ch - h) * A[1], w, h); };
    if (this.el.dataset.fit === 'contain') c.clearRect(0, 0, cw, ch);
    put(a, 1); if (b && b !== a) put(b, t); c.globalAlpha = 1;
    if (!this.ready) { this.ready = true; this.el.classList.add('ready'); if (this.onready) this.onready(); }
  }
}
const films = {};
$$('.film[data-film]').forEach((el) => { const f = new Film(el, { blendFrom: el.dataset.blend == null ? null : +el.dataset.blend, anch: (el.dataset.anch || '.5,.5').split(',').map(Number), anchM: (el.dataset.anchm || el.dataset.anch || '.5,.5').split(',').map(Number) }); (films[el.dataset.film] = films[el.dataset.film] || []).push(f); });
const film = (name) => (films[name] || []).find((f) => f.el.offsetParent !== null || getComputedStyle(f.el).display !== 'none') || (films[name] || [])[0];
const allFilms = () => Object.values(films).flat();
window.__films = films;
/* load a film when it comes within two and a half screens, drop its frames once it is three or four screens away (phones keep one or two sets in memory) */
function filmsNear() {
  const vh = innerHeight;
  for (const f of allFilms()) { if (!f.ok) continue; if (f.el.offsetParent === null && getComputedStyle(f.el).display === 'none') { if (f.state) f.stop(); continue; }
    const r = f.el.getBoundingClientRect(), nr = +(f.el.dataset.near || 2.5), near = r.bottom > -1.5 * vh && r.top < nr * vh, far = r.bottom < -3 * vh || r.top > (nr + 1.5) * vh;
    if (near && !f.state) f.start(); else if (far && f.state) f.stop(); }
}
/* films that land after the build: read FILMS.json once, probe the first frame of each listed set, then wire it */
function filmFolders(name, e) {
  let fo = e.folders || e.dirs || {};
  if (Array.isArray(fo)) fo = { d: fo[0], m: fo[1], dh: fo[2], mh: fo[3] };
  const g = (k) => { const v = fo[k] || e[k] || e[k + 'Dir']; return typeof v === 'string' ? v.replace(/\/$/, '').split('/').pop() : null; };
  return { d: g('d') || name + '-d', m: g('m') || g('d') || name + '-d', dh: g('dh'), mh: g('mh') };
}
if (/*HASJSON*/false) fetch(FROOT + 'FILMS.json', { cache: 'no-cache' }).then((r) => r.ok ? r.json() : null).then((j) => {
  if (!j) return; let L = j.films || j; if (Array.isArray(L)) L = Object.fromEntries(L.filter((e) => e && e.name).map((e) => [e.name, e]));
  Object.keys(films).forEach((name) => {
    const e = L[name]; if (!e || films[name][0].ok) return;
    const fo = filmFolders(name, e), n = +(e.frames || e.n || 0); if (!n) return;
    const probe = new Image(); probe.onload = () => {
      const cam = String(e.camera || e.camera_move || '').toLowerCase();
      const info = { n, ...fo, stops: e.stops || e.stop_frames || {}, locked: typeof e.locked === 'boolean' ? e.locked : /lock/.test(cam) && !/travel/.test(cam) };
      const bm = /locked\D{0,12}(\d+)/.exec(cam); if (bm && e.blend_from == null) info.blend_from = +bm[1];
      ['parts', 'face', 'face_m', 'blend_from', 'path', 'tells'].forEach((k) => { if (k in e) info[k] = e[k]; }); if (!info.parts && e.parts_last_frame) info.parts = e.parts_last_frame;
      FMETA[name] = info; films[name].forEach((f) => f.setInfo(info)); window.dispatchEvent(new Event('films-changed'));
    };
    probe.src = FROOT + fo.d + '/000.webp';
  });
}).catch(() => {});
