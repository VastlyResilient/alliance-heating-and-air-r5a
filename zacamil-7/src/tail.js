/* ---------- Photo drift fallback where CSS scroll-driven animations are missing (reviews, closing photo) and tilt fallback ---------- */
const hasSDA = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'));
const driftEls = hasSDA ? [] : $$('.rvx .bg, .fin .bg');
const tiltImgs = $$('.tilt img');   /* driven from scroll in JS: Chrome kept repainting a half-finished CSS view() tilt at rest */
const eo = (t) => 1 - Math.pow(1 - t, 3);
function driftUpdate() {
  const vh = innerHeight;
  driftEls.forEach((el) => {
    const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -60 || r.top > vh + 60) return;
    const t = clamp((vh - r.top) / (vh + r.height)); el.style.transform = `translate(0,${(5.5 - 11 * t).toFixed(2)}%)`;
  });
  tiltImgs.forEach((im) => {
    const r = im.getBoundingClientRect(); if (r.bottom < -40 || r.top > vh + 40) return;
    const t = eo(clamp((vh - r.top) / (vh * .48 + r.height * .48))), v = t.toFixed(3); if (im._v === v) return; im._v = v;
    const ry = parseFloat(getComputedStyle(im.parentElement).getPropertyValue('--ry')) || 0;
    im.style.transform = t >= 1 ? 'none' : `rotateX(${(8 * (1 - t)).toFixed(2)}deg) rotateY(${(ry * (1 - t)).toFixed(2)}deg) scale(${(.95 + .05 * t).toFixed(4)})`;
  });
}

/* ---------- First-screen rating counters: 4.8 and 132 count up once ---------- */
(function countUp() {
  const els = $$('[data-count]'); if (!els.length) return;
  const t0 = performance.now() + 350, dur = 1500;
  const step = (now) => { const t = eo(clamp((now - t0) / dur)); els.forEach((el) => { el.textContent = (+el.dataset.count * t).toFixed(+(el.dataset.dec || 0)); }); if (t < 1) requestAnimationFrame(step); };
  els.forEach((el) => { el.textContent = (0).toFixed(+(el.dataset.dec || 0)); }); requestAnimationFrame(step);
})();

/* ---------- THE VISIT: pinned stage; the 3D line set (visit3d.js, three.js) renders only when scroll changes ---------- */
const vsec = $('#visit'), vstage = $('#vstage'), vcanvas = $('#vc');
const vphA = $('#vphA'), vphB = $('#vphB'), vshA = $('#vshA'), vshB = $('#vshB'), vbed = $('#vbed'), vsoftA = vphA.querySelector('.soft');
const vsteps = $$('.vs', vsec).map((el) => ({ el, a: +el.dataset.a, b: +el.dataset.b })), vrail = $('#vrail'), vfill = $('#vfill');
const vplate = $('#vplateImg');
/* round 5 layers: the unit is the hp-open film (closed and branded, then taken apart for "what we found"), the joint is the
   braze film, and the thermostat is the photographed one from v3-thermostat with its reading written on the glass in HTML */
const vunit = $('#vunit'), vunitFilm = vunit.querySelector('.film'), vpts = $('#vpts'), vbraze = $('#vbraze'), vbrazeFilm = vbraze.querySelector('.film');
const vthermo = $('#vthermo'), vthImg = vthermo.querySelector('img'), ttemp = $('#ttemp'), tticks = $$('.tticks i', vthermo);
const brazeReal = !vbraze.querySelector('[data-standin]');
const unitStills = $$('.film > img', vunit), brazeStills = $$('.film > img', vbraze);
/* the part names a technician points at, with one plain line each (matched to the part names FILMS.json gives) */
const PARTS = [
  [/guard|grille/i, 'Fan guard', 'Keeps leaves and hands out of the fan.'],
  [/fan|motor|blade/i, 'Fan and motor', 'Pulls outdoor air across the coil.'],
  [/coil|fin/i, 'Coil', 'Where heat moves between the house and the outdoor air.'],
  [/compressor/i, 'Compressor', 'Pumps the refrigerant round the system.'],
  [/accum/i, 'Accumulator', 'Protects the compressor from liquid.'],
  [/revers|valve/i, 'Reversing valve', 'Switches the unit between heating and cooling.'],
  [/control|contactor|capacitor|panel|board/i, 'Controls', 'Start the compressor and fan when you call for heat or cool.'],
  [/base|pan/i, 'Base pan', 'Holds it all level and lets melt water drain.'],
  [/plate|alliance/i, null, null],
];
let VP = { key: '', list: [] };
function partList() {
  const F = vunitFilm._film; const parts = F && F.info && F.info.parts; if (!parts) return [];
  const ent = Array.isArray(parts) ? parts.map((e) => [e.name || e.part || e.label, e]) : Object.entries(parts);
  const out = [], used = new Set();
  ent.forEach(([name, e]) => {
    const m = PARTS.find((q) => q[0].test(String(name))); if (!m || !m[1] || used.has(m[1])) return; used.add(m[1]);
    const pick = (o, ph) => { if (!o) return null; if (Array.isArray(o)) return o; const k = ph ? (o.m || o.phone || o.mobile || null) : (o.d || o.full || o.desktop || null); if (k) return Array.isArray(k) ? k : [k.x, k.y]; if (!ph && o.x != null) return [o.x, o.y]; if (ph && o.xm != null) return [o.xm, o.ym]; return null; };
    out.push({ name: m[1], line: m[2], d: pick(e, false), m: pick(e, true) || null });
  });
  return out;
}
function vPoints() {
  const list = partList(), key = list.map((q) => q.name).join('|'); if (key === VP.key) return; VP.key = key; VP.list = list;
  vpts.innerHTML = list.map((q, i) => `<div class="pt"><i class="dot"></i><i class="rule"></i><p><b class="mono"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="nm"> ${q.name}</span></b></p></div>`).join('');
  const leg = $('#vleg'); if (leg) leg.innerHTML = list.map((q, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span> ${q.name}</li>`).join('');
  VP.els = $$('.pt', vpts);
}
/* labels sit in a clean column beside the unit (left-hand parts to the left, the rest to the right), each joined to its
   point by a thin level rule; names only here ("what we found"), the full lines live on the inside page */
function vPlace() {
  if (!VP.els || !VP.els.length) return;
  const F = vunitFilm._film; F.anch = [.5, .5];
  const w = vunitFilm.clientWidth, h = vunitFilm.clientHeight, por = F.portrait();
  const fw = por ? 9 : 16, fh = por ? 16 : 9, s = Math.max(w / fw, h / fh), ox = (w - fw * s) * F.anch[0], oy = (h - fh * s) * F.anch[1];
  const mob = isMobile(), colR = mob ? Math.min(w - 104, ox + .735 * fw * s) : Math.min(w - 175, ox + .765 * fw * s), colL = Math.max(140, ox + .235 * fw * s), gap = mob ? 16 : 24;
  const rows = VP.list.map((q, i) => { const xy = por ? q.m : q.d; return xy ? { i, x: ox + xy[0] * fw * s, y: oy + xy[1] * fh * s, left: !mob && xy[0] < .46 } : { i, hide: true }; });
  for (const side of [true, false]) { let last = -1e9; rows.filter((r) => !r.hide && r.left === side).sort((a, b) => a.y - b.y).forEach((r) => { r.ly = Math.max(r.y, last + gap); last = r.ly; }); }
  rows.forEach((r) => {
    const el = VP.els[r.i]; if (r.hide) { el.style.display = 'none'; return; } el.style.display = '';
    if (mob) { r.ly = r.y; } const col = mob ? r.x + 10 : r.left ? colL : colR, len = Math.abs(col - r.x);
    el.classList.toggle('l', r.left); el.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px)`;
    const rule = el.children[1], lab = el.children[2], dy = r.ly - r.y;
    rule.style.width = len.toFixed(1) + 'px'; rule.style.transform = dy ? `translate(0,${dy.toFixed(1)}px)` : 'none';
    lab.style.transform = `translate(${(r.left ? -len : len).toFixed(1)}px,${dy.toFixed(1)}px)`;
  });
}
let V3 = null, vLast = -1, vLoading = false, vW = 0, vH = 0;
const setClip = (els, v) => els.forEach((el) => { el.style.clipPath = el.style.webkitClipPath = v; el.style.visibility = v === 'hide' ? 'hidden' : 'visible'; });
function vLayout() {
  const hdr = isMobile() ? 60 : 72;
  if (isMobile()) { const zoneB = vH * .62; return { phone: true, zx: .5, zy: (hdr + (zoneB - hdr) / 2) / vH, zw: .9, zh: (zoneB - hdr) / vH * .9 }; }
  return { phone: false, zx: .7, zy: (hdr + (vH - hdr) / 2) / vH, zw: .52, zh: (vH - hdr) / vH * .84 };
}
function vFrame(force) {
  const r = vsec.getBoundingClientRect(), vh = innerHeight;
  if (!force && (r.bottom < -vh * .3 || r.top > vh * 1.3)) return;
  const p = clamp(-r.top / (vsec.offsetHeight - vstage.offsetHeight));
  if (!force && p === vLast) return; vLast = p;
  const mob = isMobile(), L = vLayout(), diag = Math.hypot(vW, vH) * 1.05;
  // step copy: one at a time, rising in and out with scroll
  let active = -1;
  vsteps.forEach((s, i) => {
    const tin = range(p, s.a, s.a + .014), tout = range(p, s.b - .014, s.b), o = Math.min(tin, 1 - tout);
    s.el.style.opacity = o.toFixed(3); s.el.style.pointerEvents = o > .6 ? 'auto' : 'none';
    const y = (26 * (1 - tin) - 26 * tout).toFixed(1);
    s.el.style.transform = mob ? `translate(0,${y}px)` : `translate(0,calc(-50% + ${y}px))`;
    if (p >= s.a) active = i;
  });
  vfill.style.transform = `scale(${range(p, .086, 1).toFixed(4)},1)`;
  vrail.style.opacity = range(p, .07, .09).toFixed(3); vrail.classList.toggle('room', p > .76);
  // the unit (hp-open): closed and branded through the call and the arrival, then it comes apart for "what we found",
  // and lifts away as the camera follows the copper line down the wall. One continuous function of scroll, no holds.
  const UF = vunitFilm._film, uN = UF && UF.ok ? UF.N - 1 : 1;
  const ufr = p < .372 ? 0 : p < .47 ? 50 * range(p, .372, .47) : 50 + 12 * range(p, .47, .50);
  if (UF && UF.ok) UF.frame(Math.min(ufr, uN));
  else if (unitStills[1]) unitStills[1].style.opacity = range(p, .38, .47).toFixed(3);
  const lift = io3(range(p, .50, .565));
  vunit.style.transform = lift > 0 ? `translate(0,${(-vH * 1.04 * lift).toFixed(1)}px)` : 'none';
  vunit.style.visibility = lift >= 1 ? 'hidden' : 'visible';
  const ptsO = range(p, .47, .495) * (1 - range(p, .505, .525)); vpts.style.opacity = ptsO.toFixed(3); const lg = $('#vleg'); if (lg) lg.style.opacity = range(p, .44, .47).toFixed(3);
  vPlace();
  vcanvas.style.opacity = p < .745 ? range(p, .49, .535).toFixed(3) : '1';
  // step 2: the van photograph opens in its frame
  const pt = ioCubic(range(p, .208, .25)); vplate.parentElement.style.clipPath = vplate.parentElement.style.webkitClipPath = pt >= 1 ? 'none' : `inset(${(42 * (1 - pt)).toFixed(2)}% ${(30 * (1 - pt)).toFixed(2)}% round 14px)`;
  vplate.style.transform = `scale(${(1.22 - .22 * pt).toFixed(4)})`;
  // 3D
  let o = null;
  if (V3) o = V3.update(p, L);
  const inside = p >= .745;
  // photograph A (mechanical room): seen through the wall opening, then the camera goes through it
  if (!inside) {
    let c;
    if (o && o.hole) c = o.hole.r > diag ? 'none' : (p > .5 ? `circle(${o.hole.r.toFixed(1)}px at ${o.hole.x.toFixed(1)}px ${o.hole.y.toFixed(1)}px)` : 'hide');
    else { const t = range(p, .62, .745); c = t <= 0 ? 'hide' : `circle(${(t * t * diag).toFixed(1)}px at ${(L.zx * vW).toFixed(1)}px ${(L.zy * vH).toFixed(1)}px)`; }
    setClip([vphA, vshA], c);
  } else setClip([vphA, vshA], 'none');
  vsoftA.style.opacity = (range(p, .758, .80) * .96).toFixed(3);
  vshA.style.opacity = range(p, .755, .80).toFixed(3);
  vbed.style.opacity = (1 - range(p, .70, .745)).toFixed(3);
  // "Done properly": the braze film opens out of the joint, plays the joint cooling, and closes back onto the cooled 3D joint
  const BF = vbrazeFilm._film, bOpen = io3(range(p, .83, .852)) * (1 - io3(range(p, .915, .935)));
  if ((BF && BF.ok) || brazeReal) {
    if (bOpen <= 0) { vbraze.style.visibility = 'hidden'; }
    else {
      const j = o && o.joint ? o.joint : { x: L.zx * vW, y: L.zy * vH }, R = vbraze.getBoundingClientRect(), S = vstage.getBoundingClientRect();
      const bx = R.left - S.left, by = R.top - S.top, bw = R.width, bh = R.height, cx = j.x - bx, cy = j.y - by;
      const ins = (v) => (v * (1 - bOpen)).toFixed(1);
      vbraze.style.visibility = 'visible';
      vbraze.style.clipPath = vbraze.style.webkitClipPath = `inset(${ins(cy)}px ${ins(bw - cx)}px ${ins(bh - cy)}px ${ins(cx)}px round ${(14 + 40 * (1 - bOpen)).toFixed(1)}px)`;
    }
    const bp = range(p, .845, .915);
    if (BF && BF.ok) BF.frame(45 * bp); else if (brazeStills[1]) brazeStills[1].style.opacity = bp.toFixed(3);
  } else vbraze.style.visibility = 'hidden';
  // "Comfort, dialed in": the photographed thermostat; the reading counts on its glass
  if (vthImg) {
    const tp = io3(range(p, .93, .952)), tth = o && o.thermo;
    if (tp <= 0 || !tth) vthermo.style.visibility = 'hidden';
    else {
      const d = 2 * tth.r * THR;
      vthermo.style.visibility = 'visible'; vthermo.style.opacity = tp.toFixed(3);
      vthermo.style.transform = `translate(${(tth.x - 200).toFixed(1)}px,${(tth.y - 200).toFixed(1)}px) scale(${(d / 400 * (.94 + .06 * tp)).toFixed(4)})`;
      const cool = HTML.dataset.season === 'cool', dd = io3(range(p, .945, .972)), T0 = cool ? 78 : 64, T1 = cool ? 72 : 70, tv = Math.round(lerp(T0, T1, dd));
      if (ttemp.textContent !== String(tv)) ttemp.textContent = tv;
      const lit = Math.round(dd * tticks.length); tticks.forEach((t, i) => t.classList.toggle('on', i < lit));
      vthermo.classList.toggle('warm', dd >= 1);
    }
  }
  // photograph B (the warm room): opens out of the thermostat face
  const ap = ioCubic(range(p, .974, .997));
  if (ap <= 0) setClip([vphB, vshB], 'hide');
  else {
    const cx = o && o.thermo ? o.thermo.x : L.zx * vW, cy = o && o.thermo ? o.thermo.y : L.zy * vH, r0 = o && o.thermo ? o.thermo.r * .9 : 40;
    setClip([vphB, vshB], ap >= 1 ? 'none' : `circle(${(r0 + (diag - r0) * ap * ap).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`);
  }
}
/* the thermostat photograph: ring outer radius as a share of the image half-width; the face centre is the image centre */
const THR = .5 / .265 * (580 / 1000);   /* the cut square keeps 0.21-0.79 of the 2000px cutout: glass r = .265/.58 of it */   /* image half-width over the projected face radius; tuned against the photo when it lands */
function vMeasure() { vW = vstage.clientWidth; vH = vstage.clientHeight; if (V3) V3.resize(vW, vH); vPoints(); VP.key = ''; vPoints(); vFrame(true); }
async function vLoad() {
  if (vLoading) return; vLoading = true;
  try {
    const [T, rb, re, mod] = await Promise.all([import('three'), import('three/addons/geometries/RoundedBoxGeometry.js'), import('three/addons/environments/RoomEnvironment.js'), import('./visit3d.js')]);
    if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('400 40px "League Gothic"'), document.fonts.load('700 34px "Roboto Mono"'), document.fonts.load('400 26px "Roboto Mono"')]), new Promise((r) => setTimeout(r, 1500))]);
    V3 = mod.buildVisit(T, rb.RoundedBoxGeometry, re.RoomEnvironment, vcanvas, { photoThermo: !!vthImg });
    window.__visit = V3;
    vMeasure();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      vsec.classList.add('gl-on');
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!vcanvas.getAnimations().length && getComputedStyle(vcanvas).opacity !== '1') { vsec.classList.remove('gl-on'); void vcanvas.offsetWidth; vsec.classList.add('gl-on'); } }));
    }));
  } catch (err) { V3 = null; console.warn('The 3D line set is unavailable; showing the still.', err && err.message); }
}
{ const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  /* build the 3D scene while the visitor is still on the first screen (a one-off ~150 ms task), never mid-scroll */
  const go = () => idle(vLoad, { timeout: 1500 });
  if (document.readyState === 'complete') setTimeout(go, 300); else addEventListener('load', () => setTimeout(go, 300), { once: true });
  const vio = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { vio.disconnect(); go(); } }, { rootMargin: '200% 0px 200% 0px' }); vio.observe(vsec); }
/* decode photographs about two screens before they arrive, so no decode lands mid-scroll */
{ const dio = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; dio.unobserve(e.target); const im = e.target; im.loading = 'eager'; if (im.decode) im.decode().catch(() => {}); }), { rootMargin: '200% 0px 200% 0px' });
  $$('img[loading="lazy"]').forEach((im) => dio.observe(im)); }
vcanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); vsec.classList.remove('gl-on'); V3 = null; });
