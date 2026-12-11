(function(){
/* Round 5 "Tell us what's wrong". One scheduler: scroll sets a target for each piece; a time-based ease (110 ms) glides each piece
   toward its target every animation frame and stops as soon as everything has arrived, so the page draws nothing at rest.
   The page itself scrolls natively: no scroll-jacking, no snapping, no holds. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const sm = (t) => t * t * (3 - 2 * t);
const eio = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo = (t) => 1 - Math.pow(1 - t, 3);
const isPhone = () => matchMedia('(max-width:767px)').matches;
const H = document.documentElement;
const TAU = .11; // seconds: the playhead's ease
const pinP = (sec, st) => { const span = sec.offsetHeight - st.offsetHeight; return span > 0 ? clamp(-sec.getBoundingClientRect().top / span) : 0; };
const setO = (el, v) => { const s = v.toFixed(3); if (el._o !== s) { el._o = s; el.style.opacity = s; } };
const setT = (el, v) => { if (el._t !== v) { el._t = v; el.style.transform = v; } };
const setV = (el, on) => { if (el._v !== on) { el._v = on; el.classList.toggle('vis', on); } };
// a plateau cross-fade: item i is fully shown while the playhead s is within .3 of it, and fades out between .3 and .52 (so neighbours overlap)
const bump = (s, i) => 1 - sm(seg(Math.abs(s - i), .4, .6));

/* ---------------- season ---------------- */
const seasonListeners = [];
const season = () => H.dataset.season === 'cool' ? 'cool' : 'heat';
function setSeason(s) {
  if (s === season()) return;
  H.dataset.season = s;
  try { const u = new URL(location.href); u.searchParams.set('season', s); history.replaceState(null, '', u); } catch (e) {}
  $$('.season button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === s)));
  seasonListeners.forEach((f) => f(s));
  layoutAll();
}
$$('.season button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.s === season())); b.addEventListener('click', () => setSeason(b.dataset.s)); });

/* ---------------- reveals ---------------- */
const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('[data-rv]').forEach((el) => rio.observe(el));

/* ---------------- big photographs load and decode about two screens early, so none decodes as it arrives ---------------- */
const pio = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const im = e.target; pio.unobserve(im); im.loading = 'eager'; if (im.decode) im.decode().catch(() => {}); }), { rootMargin: '2000px 0px 2000px 0px' });
$$('img[loading=lazy]').forEach((im) => pio.observe(im));

/* ---------------- films: canvas frame sequences (never <video>), wired by name from FILMS.json at build time ---------------- */
let FJ = {}; try { FJ = JSON.parse(($('#films-json') || {}).textContent || '{}') || {}; } catch (e) { FJ = {}; }
let EXT = 'webp';
const webpP = Promise.resolve('webp'); // every browser the page supports reads WebP; the NNN.jpg fallbacks are never requested
const net = navigator.connection || {};
let anyTick = () => {};
class Seq {
  // frames of one film; drawn by its owner (a .film block or the hero), never on its own
  constructor(name) { this.name = name; this.e = FJ[name] || null; this.frames = []; this.loaded = 0; this.hdn = 0; this.started = false; this.portrait = false; this.onload = null; }
  get n() { return this.e ? this.e.n : 0; }
  async load(portrait, canW) {
    if (this.started || !this.e) return; this.started = true; this.portrait = portrait; await webpP;
    const e = this.e, N = e.n, base = e.dir + (portrait ? e.m : e.d) + '/';
    const one = (i) => new Promise((res) => { if (this.frames[i]) return res(); const im = new Image(); im.decoding = 'async'; im.src = base + String(i).padStart(3, '0') + '.' + EXT;
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (!this.frames[i]) { this.frames[i] = im; this.loaded++; this.onload && this.onload(); } res(); }); im.onerror = () => res(); });
    await one(0); await one(N - 1);
    for (const st of [8, 4, 2, 1]) { const q = []; for (let i = 0; i < N; i += st) q.push(i); for (let k = 0; k < q.length; k += 6) await Promise.all(q.slice(k, k + 6).map(one)); }
    const fw = portrait ? 720 : 1280; if (!e.hd || EXT !== 'webp' || /[?&]hd=0\b/.test(location.search) || net.saveData || /(^|-)2g|3g/.test(net.effectiveType || '') || canW < fw * 1.1) return;
    const hb = e.dir + (portrait ? e.mh : e.dh) + '/', q = [], seen = new Set(), add = (i) => { if (!seen.has(i)) { seen.add(i); q.push(i); } };
    for (const st of [8, 4, 2, 1]) for (let i = 0; i < N; i += st) add(i);
    const hd = (i) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.src = hb + String(i).padStart(3, '0') + '.webp';
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { this.frames[i] = im; this.hdn++; this.onload && this.onload(); res(); }); im.onerror = () => res(); });
    for (let k = 0; k < q.length; k += 4) await Promise.all(q.slice(k, k + 4).map(hd));
  }
  near(i) { const F = this.frames, N = this.n; if (F[i]) return F[i]; for (let d = 1; d < N; d++) { if (F[i - d]) return F[i - d]; if (F[i + d]) return F[i + d]; } return null; }
  // the frame(s) for a position f in [0, N-1]: snap on travelling shots, blend neighbours where the camera is locked
  pick(f) { const e = this.e, bl = e.blend && f >= (e.blendFrom || 0), i0 = bl ? Math.floor(f) : Math.round(f), t = bl ? f - i0 : 0;
    const a = this.near(i0), b = t > .02 ? this.near(Math.min(this.n - 1, i0 + 1)) : null; return { a, b: b !== a ? b : null, t, key: i0 + ':' + (t > .02 ? t.toFixed(2) : 0) }; }
}
const coverDraw = (c, im, W, Hh, A, al = 1) => { const s = Math.max(W / im.naturalWidth, Hh / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; c.globalAlpha = al; c.drawImage(im, (W - w) * A[0], (Hh - h) * A[1], w, h); };
class Film {
  constructor(el) {
    this.el = el; this.name = el.dataset.film; this.can = el.querySelector('canvas'); this.ctx = this.can.getContext('2d');
    this.seq = new Seq(this.name); this.key = ''; this.f = 0;
    this.A = (el.dataset.anch || '.5,.5').split(',').map(Number); this.Am = (el.dataset.anchm || el.dataset.anch || '.5,.5').split(',').map(Number);
    el._film = this; this.draws = 0;
    this.seq.onload = () => { this.key = ''; anyTick(); };
    if (this.seq.e) { el.classList.add('has-film'); this.io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) this.load(); }, { rootMargin: '150% 0px 150% 0px' }); this.io.observe(el); }
  }
  size() { const W = this.el.clientWidth, Hh = this.el.clientHeight; if (!W || !Hh) return false; const dpr = Math.min(devicePixelRatio || 1, 3, 2560 / Math.max(W, Hh)); const cw = Math.round(W * dpr), ch = Math.round(Hh * dpr); if (cw !== this.can.width || ch !== this.can.height) { this.can.width = cw; this.can.height = ch; this.key = ''; } this.portrait = Hh > W * 1.05; return true; }
  load() { if (this.seq.started || !this.seq.e || !this.size()) return; if (this.io) this.io.disconnect(); this.seq.load(this.portrait, this.can.width); }
  set(p) { // p in [0,1] (already eased by the owner)
    this.p = clamp(p); const s = this.seq; if (!s.e || !s.loaded) return;
    const pk = s.pick(this.p * (s.n - 1)); const key = pk.key + ':' + s.loaded + ':' + s.hdn + ':' + this.can.width; if (key === this.key || !pk.a) return; this.key = key;
    const A = this.portrait ? this.Am : this.A, c = this.ctx, W = this.can.width, Hh = this.can.height;
    coverDraw(c, pk.a, W, Hh, A, 1); if (pk.b) coverDraw(c, pk.b, W, Hh, A, pk.t); c.globalAlpha = 1; this.draws++;
    if (!this.el.classList.contains('ready')) this.el.classList.add('ready');
  }
}
const films = $$('.film').map((el) => new Film(el));
window.__films = films;

/* ---------------- the scheduler: scroll sets targets, the ease glides toward them, then everything stops ---------------- */
const MO = []; let raf = 0, last = 0, forceAll = false;
function measure() {
  const vh = innerHeight;
  MO.forEach((m) => { const r = m.sec.getBoundingClientRect(); m.near = !(r.bottom < -vh * .6 || r.top > vh * 1.6);
    if (!m.near) return; m.t = m.st ? pinP(m.sec, m.st) : -r.top; if (m.c == null || m.jump) { m.c = m.t; m.jump = false; } });
}
function frame(now) {
  raf = 0; const dt = last ? Math.min(.1, (now - last) / 1000) : .016; last = now; const k = 1 - Math.exp(-dt / TAU); let moving = false; const fa = forceAll; forceAll = false;
  MO.forEach((m) => { if (!m.near) return; const d = m.t - m.c;
    if (m.ease && Math.abs(d) > 1e-4) { m.c += d * k; moving = true; } else m.c = m.t;
    if (m.c !== m.drawn || fa) { m.drawn = m.c; m.update(m.c); } });
  driftUpdate();
  if (moving) raf = requestAnimationFrame(frame); else last = 0;
}
function tick() { measure(); if (!raf) raf = requestAnimationFrame(frame); }
anyTick = () => { forceAll = true; tick(); };

/* ---------------- 1. first screen + the thermostat ---------------- */
(() => {
  const sec = $('#top'); if (!sec) return;
  const pin = sec.querySelector('.hpin'), cv = sec.querySelector('.hcv'), c = cv.getContext('2d'), text = sec.querySelector('.htext');
  const glass = sec.querySelector('.glass'), ticks = $$('.ticks i', glass), panel = $('#tpanel'), DATA = JSON.parse($('#hero-data').textContent);
  const FE = .38, CT = .45, S0 = .48, S1 = .97, N = 5; // film ends; the control is set; the five problems run from S0 to S1 (no holds)
  const st = {}; // per season: start/end stills, frost, the film's frames
  const getImg = (src) => new Promise((res) => { if (!src) return res(null); const im = new Image(); im.decoding = 'async'; im.src = src; im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => res(im)); im.onerror = () => res(null); });
  let W = 0, Hh = 0, dpr = 1, portrait = false, PR = null, IX = null, key = '', ready = false;
  function S() { const s = season(); if (!st[s]) { const d = DATA[s]; st[s] = { d, seq: d.film ? new Seq(d.film) : null, imgs: {} };
      const o = st[s]; if (o.seq) o.seq.onload = () => { key = ''; anyTick(); };
      Promise.all([getImg(d.start), getImg(d.end), getImg(d.frost)]).then(([a, b, f]) => { o.imgs = { start: a, end: b, frost: f }; o.ok = !!b; if (b) o.feather = feather(b); key = ''; ready = true; sec.classList.add('live'); anyTick(); }); }
    const o = st[s]; if (o.seq && !o.seq.started && W) o.seq.load(portrait, cv.width); return o; }
  // a copy of the end still whose lower edge fades out, so on phones the photograph melts into its own frost below it
  function feather(im) { const cc = document.createElement('canvas'), w = Math.min(1600, im.naturalWidth), h = Math.round(im.naturalHeight * w / im.naturalWidth); cc.width = w; cc.height = h; const x = cc.getContext('2d'); x.drawImage(im, 0, 0, w, h); x.globalCompositeOperation = 'destination-in'; const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#000'); g.addColorStop(.8, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); return cc; }
  // where the face is in the end still, as fractions of that image (from FILMS.json, or measured for a stand-in still)
  const face = (o) => { const f = o.d.face || {}; const g = f.full || f.d || f.frame || f; return { cx: +(g.cx ?? g.x ?? .5), cy: +(g.cy ?? g.y ?? .5), r: +(g.r ?? g.radius ?? .27), ring: +(g.ring ?? g.ring_r ?? (g.r ?? .27) * 1.28), rot: g.rot !== false }; };
  sec._layout = () => {
    W = pin.clientWidth; Hh = pin.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2.5, 2600 / Math.max(W, Hh)); portrait = Hh > W * 1.05;
    cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); key = '';
    const pr = panel.getBoundingClientRect(), sr = pin.getBoundingClientRect();
    // measure the tallest answer so the panel never changes size while the answers cross-fade
    const items = $$(`.tset.s-${season()} .ti`, panel); let mh = 0; items.forEach((it) => { mh = Math.max(mh, it.offsetHeight); }); items.forEach((it) => { it.parentElement.style.minHeight = mh + 'px'; });
    const r2 = panel.getBoundingClientRect(); PR = { x: r2.left - sr.left, y: r2.top - sr.top, w: r2.width, h: r2.height };
    const ix = pin.querySelector(`.tidx.s-${season()}`); if (ix) { const r3 = ix.getBoundingClientRect(); IX = { x: r3.left - sr.left - 8, w: r3.width }; }
    pin.style.setProperty('--ph', PR.h + 'px'); S();
  };
  // the end still's placement: A = as the film ends (cover, like the film), B = the control layout (room for the answer beside or under it)
  function place(o, t) {
    const im = o.imgs.end, iw = im.naturalWidth, ih = im.naturalHeight, f = face(o), X = W * dpr, Y = Hh * dpr;
    let sA = Math.max(X / iw, Y / ih), oxA, oyA = (Y - ih * sA) / 2;
    if (portrait && o.d.film && FJ[o.d.film] && FJ[o.d.film].px) { const cw = ih * 9 / 16, x0 = (iw - cw) * FJ[o.d.film].px[1]; sA = Y / ih; oxA = -x0 * sA - (cw * sA - X) / 2; }
    else oxA = (X - iw * sA) * (portrait ? clamp(f.cx + (f.cx - .5) * .4) : .5);
    let sB = sA, oxB = oxA, oyB = oyA;
    if (portrait) { const top = (PR ? PR.y : Hh * .6) * dpr, hdr = (isPhone() ? 60 : 72) * dpr; const ringT = Math.min(.42 * X, (top - hdr - 84 * dpr) / 2);
      sB = Math.max(ringT / (f.ring * ih), X / iw); const cy = hdr + (top - 48 * dpr - hdr) * .5; oxB = X / 2 - f.cx * iw * sB; oyB = cy - f.cy * ih * sB; }
    else { // keep the thermostat clear of the answer on the left and the index on the right, within the photograph's own slack
      const R0 = f.ring * ih * sA, lo = ((PR ? PR.x + PR.w : W * .4) + 48) * dpr + R0, hi = ((IX ? IX.x : W - 40) - 36) * dpr - R0;
      const want = lo <= hi ? clamp(oxA + f.cx * iw * sA, lo, hi) : (lo + hi) / 2, cx = oxA + f.cx * iw * sA;
      oxB = clamp(oxA + (want - cx), X - iw * sA, 0); }
    const e = eio(t), s = lerp(sA, sB, e), ox = lerp(oxA, oxB, e), oy = lerp(oyA, oyB, e);
    return { s, ox, oy, cx: ox + f.cx * iw * s, cy: oy + f.cy * ih * s, r: f.r * ih * s, ring: f.ring * ih * s, f };
  }
  let on = -1, lit = -1;
  const sets = () => { const s = season(); return { g: $$(`.gset.s-${s} .gi`, glass), a: $$(`.tset.s-${s} .ti`, panel), b: $$(`.tidx.s-${s} button`, pin) }; };
  let E = sets();
  seasonListeners.push(() => { E = sets(); on = -1; lit = -1; key = ''; });
  const o = { sec, st: pin, ease: true, update(p) {
    const ob = S(); if (!ob.ok) return;
    // words: leave in the first part of the runway
    const tw = seg(p, .035, .12); setO(text, 1 - tw); setT(text, tw ? `translate(0,${(-36 * eio(tw)).toFixed(1)}px)` : 'none'); text.style.visibility = tw >= 1 ? 'hidden' : '';
    const ctl = seg(p, FE, CT), sidx = clamp(seg(p, S0, S1) * (N - 1), 0, N - 1);
    const X = cv.width, Y = cv.height;
    const k2 = [p < FE ? 'f' + (p / FE).toFixed(4) : 'c' + ctl.toFixed(4), sidx.toFixed(3), X, Y, ob.seq ? ob.seq.loaded + ':' + ob.seq.hdn : 0, season()].join('|');
    if (k2 !== key) { key = k2;
      if (p < FE || !ob.imgs.end) { // the camera crosses the room
        const fp = sm(clamp(p / FE)), sq = ob.seq;
        if (sq && sq.loaded) { const fi = fp * (sq.n - 1), pk = sq.pick(fi); if (pk.a) { const A = [.5, .5]; coverDraw(c, pk.a, X, Y, A, 1); if (pk.b) coverDraw(c, pk.b, X, Y, A, pk.t);
          // the ALLIANCE wordmark, drawn on the glass along the face's own track, fading in as the camera settles
          const tr = ob.d.track; if (ob.d.mark && tr && tr.length) { let k = 0; while (k < tr.length - 2 && tr[k + 1][0] <= fi) k++; const a = tr[k], b = tr[k + 1] || a, u = b[0] > a[0] ? clamp((fi - a[0]) / (b[0] - a[0])) : 0, o = portrait ? 4 : 1;
            const im = pk.a, s = Math.max(X / im.naturalWidth, Y / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s, ox = (X - w) / 2, oy = (Y - h) / 2;
            mark(ox + lerp(a[o], b[o], u) * w, oy + lerp(a[o + 1], b[o + 1], u) * h, lerp(a[o + 2], b[o + 2], u) * h, sm(seg(fi, 78, 104))); } } }
        else { // stills only: start still, cross-fading into the end still (no zoom on a still)
          const a = ob.imgs.start || ob.imgs.end, b = ob.imgs.end, A = [portrait ? .84 : .5, .5];
          coverDraw(c, a, X, Y, A, 1); if (b && b !== a) coverDraw(c, b, X, Y, A, sm(seg(fp, .35, 1))); }
        c.globalAlpha = 1;
      } else drawControl(ob, ctl, sidx);
    }
    // glass and answer: light up as the camera arrives; then the five problems cross-fade with the scroll
    const vis = seg(p, FE - .015, CT + .01), pv = portrait ? seg(p, FE + (CT - FE) * .55, CT + .015) : vis; // on phones the answer waits until the thermostat has moved up
    setO(panel, pv); panel.style.visibility = pv > .01 ? 'visible' : 'hidden';
    $$('.tidx', pin).forEach((x) => { setO(x, pv); x.style.visibility = pv > .01 ? 'visible' : 'hidden'; });
    E.a.forEach((el, i) => { const w = bump(sidx, i); setO(el, w); setV(el, w > .02); setT(el, `translate(0,${((i - sidx) * 14).toFixed(1)}px)`); });
    E.g.forEach((el, i) => setO(el, bump(sidx, i)));
    const kk = Math.round(sidx); if (kk !== on) { on = kk; E.b.forEach((b, i) => b.classList.toggle('on', i === kk)); }
    if (p >= FE - .02) { const pl = place(ob, ctl); const sc = (pl.r * .96) / dpr / 200; setT(glass, `translate(${(pl.cx / dpr - 200 * sc).toFixed(1)}px,${(pl.cy / dpr - 200 * sc).toFixed(1)}px) scale(${sc.toFixed(4)})`); }
    setO(glass, vis);
    // the lit arc on the glass moves continuously between the problems' readings
    const arc = ob.d.arc, i0 = Math.min(N - 2, Math.floor(sidx)), A = lerp(arc[i0], arc[i0 + 1], sm(sidx - i0)), n = Math.round(A * (ticks.length - 1));
    if (n !== lit) { lit = n; ticks.forEach((t, j) => t.classList.toggle('lit', j <= n)); }
  } };
  // the small red ALLIANCE on the black glass (the film's own lettering was painted out): thin, spaced capitals, a faint glow
  function mark(x, y, r, a) { if (a <= 0 || r < 6) return; const fs = Math.max(5, r * .118); c.save(); c.globalAlpha = a; c.fillStyle = '#F0283F'; c.shadowColor = 'rgba(240,40,63,.45)'; c.shadowBlur = fs * .5;
    c.font = `400 ${fs.toFixed(1)}px Jost, "Roboto Mono", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if ('letterSpacing' in c) c.letterSpacing = (fs * .22).toFixed(1) + 'px';
    c.fillText('ALLIANCE', x + ('letterSpacing' in c ? fs * .11 : 0), y + r * .62); c.restore(); }
  function drawControl(ob, ctl, sidx) {
    const X = cv.width, Y = cv.height, im = ob.imgs.end, fr = ob.imgs.frost, pl = place(ob, ctl), iw = im.naturalWidth * pl.s, ih = im.naturalHeight * pl.s;
    // 1. frost under everything (fills what the photograph no longer covers on phones), 2. the photograph, 3. its ring turned with the scroll
    if (fr) { c.globalAlpha = 1; coverDraw(c, fr, X, Y, [.5, .5], 1); c.drawImage(fr, pl.ox, pl.oy, iw, ih); if (pl.oy + ih < Y) { c.save(); c.translate(0, (pl.oy + ih) * 2); c.scale(1, -1); c.drawImage(fr, pl.ox, pl.oy, iw, ih); c.restore(); } }
    else { c.fillStyle = '#E9E4DD'; c.fillRect(0, 0, X, Y); }
    c.drawImage(portrait && ob.feather && ctl > 0 ? ob.feather : im, pl.ox, pl.oy, iw, ih);
    const ang = (-sidx * 16 - eio(ctl) * 8) * Math.PI / 180;
    if (pl.f.rot) { c.save(); c.beginPath(); c.arc(pl.cx, pl.cy, pl.ring * 1.01, 0, Math.PI * 2); c.arc(pl.cx, pl.cy, pl.r * 1.02, 0, Math.PI * 2, true); c.clip();
    c.translate(pl.cx, pl.cy); c.rotate(ang); c.translate(-pl.cx, -pl.cy); c.drawImage(im, pl.ox, pl.oy, iw, ih); c.restore(); }
    if (ob.d.mark) mark(pl.cx, pl.cy, pl.r, 1);
    // 4. the frosted glass under the answer: the same photograph, pre-blurred, cut to the panel's shape
    if (fr && PR) { const a = seg(ctl, portrait ? .55 : .2, 1); if (a > 0) { const x = PR.x * dpr, y = PR.y * dpr, w = PR.w * dpr, h = PR.h * dpr, rr = 22 * dpr;
      c.save(); c.globalAlpha = a; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, rr) : c.rect(x, y, w, h); c.clip();
      c.drawImage(fr, pl.ox, pl.oy, iw, ih); if (pl.oy + ih < Y) { c.translate(0, (pl.oy + ih) * 2); c.scale(1, -1); c.drawImage(fr, pl.ox, pl.oy, iw, ih); } c.restore(); c.globalAlpha = 1; } }
  }
  MO.push(o); window.__hero = o;
  // pick a problem: scroll to its place (the page scroll stays the only playhead); tap the thermostat for the next one; drag it with a mouse
  const yFor = (i) => { const span = sec.offsetHeight - pin.offsetHeight, top = sec.getBoundingClientRect().top + scrollY; return Math.round(top + span * (S0 + (S1 - S0) * i / (N - 1))); };
  pin.addEventListener('click', (e) => { const b = e.target.closest('.tidx button'); if (b) scrollTo({ top: yFor(+b.dataset.i), behavior: 'smooth' }); });
  const onFace = (e) => { if (!ready || o.c < CT) return false; const ob = S(), pl = place(ob, 1), r = pin.getBoundingClientRect(), x = (e.clientX - r.left) * dpr, y = (e.clientY - r.top) * dpr; return Math.hypot(x - pl.cx, y - pl.cy) < pl.ring; };
  let drag = null;
  pin.addEventListener('pointerdown', (e) => { if (e.button || !onFace(e)) return; drag = { x: e.clientX, y0: scrollY, moved: false, id: e.pointerId, mouse: e.pointerType === 'mouse' }; });
  addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id || !drag.mouse) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true; if (drag.moved) { const per = (yFor(1) - yFor(0)) / (W * .16); scrollTo(0, drag.y0 + dx * per); } });
  addEventListener('pointerup', (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.moved) { const i = Math.round(clamp(seg(o.c, S0, S1)) * (N - 1)); scrollTo({ top: yFor((i + 1) % N), behavior: 'smooth' }); } });
  addEventListener('pointercancel', () => { drag = null; });
  pin.addEventListener('pointermove', (e) => { pin.style.cursor = onFace(e) ? 'grab' : ''; });
})();

/* ---------------- 2. why people stay: the gauge sweeps, then the reasons wipe in on their photographs ---------------- */
(() => {
  const sec = $('#why'); if (!sec) return;
  const st = sec.querySelector('.mstage'), L = $$('.wl', sec), T = $$('.wt', sec), pan = sec.querySelector('.wpanel'), f = sec.querySelector('.film')._film;
  const N = L.length - 1, G = .26, A0 = .27, STEP = (.97 - A0) / N; // gauge sweep over the first fifth; then one reason per step
  const gEnd = () => { const e = f.seq.e; if (!e) return 1; const s = e.stops; const last = Array.isArray(s) && s.length ? s[s.length - 1] : e.n - 1; return clamp(last / (e.n - 1)); };
  sec._layout = () => { const sr = st.getBoundingClientRect(), r = pan.getBoundingClientRect();
    const ins = `inset(${(r.top - sr.top).toFixed(0)}px ${(sr.right - r.right).toFixed(0)}px ${(sr.bottom - r.bottom).toFixed(0)}px ${(r.left - sr.left).toFixed(0)}px round 22px)`;
    L.forEach((l) => l.style.setProperty('--pclip', ins)); };
  MO.push({ sec, st, ease: true, update(p) {
    f.set(sm(seg(p, 0, G)) * gEnd());
    // layer k wipes up from the bottom edge over its step; the words cross-fade a little later, with overlap
    let s = 0;
    for (let k = 1; k <= N; k++) { const a = A0 + (k - 1) * STEP, t = seg(p, a, a + STEP * .45); setT(L[k], 'none'); L[k].style.clipPath = t >= 1 ? 'none' : `inset(${((1 - eio(t)) * 100).toFixed(2)}% 0 0 0)`; L[k].style.visibility = t > 0 ? 'visible' : 'hidden'; s += seg(p, a + STEP * .12, a + STEP * .42); }
    T.forEach((el, i) => { const w = bump(s, i); setO(el, w); setV(el, w > .02); setT(el, `translate(0,${((i - s) * 16).toFixed(1)}px)`); });
  } });
})();

/* ---------------- 3. chapters: the film runs the whole runway; the giant word rises and then stays ---------------- */
$$('.chap').forEach((ch) => {
  const sec = ch.querySelector('.ccurtain'), st = ch.querySelector('.cstage'), f = ch.querySelector('.film')._film, ls = $$('.cword .l', ch);
  const fend = ch.querySelector('.fend');
  MO.push({ sec, st, ease: true, update(p) {
    const fp = p < .55 ? .88 * seg(p, 0, .55) : .88 + .12 * seg(p, .55, 1);
    f.set(fp); if (fend && !f.seq.e) setO(fend, sm(seg(p, .2, .6)));
    ls.forEach((l, i) => { const t = eo(seg(p, .48 + i * .012, .58 + i * .012)); setT(l, t >= 1 ? 'none' : `translate(0,${((1 - t) * 105).toFixed(1)}%)`); });
  } });
  // services: tabs, one answer at a time
  const tabs = $$('.stab', ch), ans = $$('.sans', ch);
  tabs.forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.i; tabs.forEach((x, j) => { x.classList.toggle('on', i === j); x.setAttribute('aria-pressed', String(i === j)); }); ans.forEach((a, j) => a.classList.toggle('on', i === j)); }));
});
// the service cards never change height between tabs: the tallest answer sets it
// the frosted copy under each service card is cut to that card's own size
function sizeSvc() { $$('.sans').forEach((a) => { const fig = a.querySelector('.sph'), card = a.querySelector('.scard'), fr = a.querySelector('.sfr'); if (!fig || !card || !fr || isPhone()) return;
  const vis = a.style.visibility; a.style.visibility = 'hidden'; a.style.display = '';
  const f = fig.getBoundingClientRect(), c = card.getBoundingClientRect(); if (!f.width || !c.width) return;
  fr.style.clipPath = `inset(${(c.top - f.top).toFixed(0)}px ${(f.right - c.right).toFixed(0)}px ${(f.bottom - c.bottom).toFixed(0)}px ${(c.left - f.left).toFixed(0)}px round 18px)`; a.style.visibility = vis; }); }

/* ---------------- sign-off: the sheen crosses the logo with the scroll ---------------- */
(() => {
  const sec = $('#signoff'); if (!sec) return; const lg = sec.querySelector('.lg');
  MO.push({ sec, st: null, ease: false, update() { const vh = innerHeight, r = lg.getBoundingClientRect(); lg.style.setProperty('--sx', (100 - eio(seg((vh - r.top) / vh, .15, .75)) * 100).toFixed(2) + '%'); } });
})();

/* ---------------- questions: fine airflow lines that move only with the scroll ---------------- */
(() => {
  const sec = $('#faq'), cv = sec && sec.querySelector('.air'); if (!cv) return;
  const c = cv.getContext('2d'); let W = 0, Hh = 0, dpr = 1;
  sec._layout = () => { W = sec.clientWidth; Hh = sec.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); };
  MO.push({ sec, st: null, ease: false, update() {
    if (!W) sec._layout(); const r = sec.getBoundingClientRect(), ph = (innerHeight - r.top) / (innerHeight + r.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Hh);
    const col = getComputedStyle(H).getPropertyValue('--sea').trim() || '#C4122F'; c.strokeStyle = col; c.lineWidth = 1;
    for (let k = 0; k < 16; k++) { const y0 = Hh * (k + .5) / 16, amp = 18 + (k % 5) * 7, fr = .0026 + (k % 4) * .0007, sh = ph * 9 + k * 1.7;
      c.globalAlpha = .1 + (k % 3) * .05; c.beginPath();
      for (let x = 0; x <= W; x += 12) { const y = y0 + Math.sin(x * fr + sh) * amp + Math.sin(x * fr * 2.3 - sh * .6) * amp * .3; x ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke(); }
    c.globalAlpha = 1;
  } });
  seasonListeners.push(() => anyTick());
})();

/* ---------------- frosted backdrops drift slower than the page where CSS scroll-driven animations are missing ---------------- */
const noTL = !(CSS.supports && CSS.supports('animation-timeline: view()'));
const driftEls = noTL ? $$('[data-drift]') : [];
const flogo = noTL ? $('#flogo') : null;
function driftUpdate() {
  if (!noTL) return; const vh = innerHeight;
  driftEls.forEach((el) => { const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -60 || r.top > vh + 60) return;
    const t = clamp((vh - r.top) / (vh + r.height)); setT(el, `translate(0,${(-4.5 + 9 * t).toFixed(2)}%)`); });
  if (flogo) { const r = flogo.getBoundingClientRect(); if (r.top < vh + 40 && r.bottom > -40) { const t = clamp((vh - r.top) / (vh * .45)); setT(flogo, `scale(${(.82 + .18 * t).toFixed(4)})`); setO(flogo, .2 + .8 * t); } }
}

function layoutAll() {
  films.forEach((f) => { if (f.size()) { f.key = ''; if (f.seq.e && !f.seq.started && f.el.offsetParent !== null) { const r = f.el.getBoundingClientRect(); if (r.top < innerHeight * 2.5 && r.bottom > -innerHeight * 1.5) f.load(); } } });
  sizeSvc(); MO.forEach((m) => { m.sec._layout && m.sec._layout(); m.jump = true; m.drawn = null; }); forceAll = true; measure(); if (!raf) raf = requestAnimationFrame(frame);
}
addEventListener('scroll', tick, { passive: true });
let rzT = 0, lastW = innerWidth; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { layoutAll(); lastW = innerWidth; }, 80); });
layoutAll();
if (document.fonts) document.fonts.ready.then(layoutAll);
addEventListener('load', layoutAll);
// ?probe: a readout for checking on a real phone (frame, frames loaded, Reduce Motion); visitors never see it
if (/[?&]probe\b/.test(location.search)) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:999;background:rgba(0,0,0,.7);color:#fff;font:11px/1.3 monospace;padding:6px 8px;border-radius:6px;pointer-events:none'; document.body.appendChild(d);
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches; let n = 0, t0 = performance.now();
  const loop = () => { n++; const t = performance.now(); if (t - t0 > 500) { d.textContent = 'RM ' + (rm ? 'on' : 'off') + ' · ' + films.map((f) => f.name + ' ' + (f.seq.e ? Math.round((f.p || 0) * (f.seq.n - 1)) + '/' + f.seq.loaded : 'still')).join(' · '); n = 0; t0 = t; } requestAnimationFrame(loop); }; loop(); }
})();
