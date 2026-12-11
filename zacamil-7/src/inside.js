(function(){
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io3 = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const range = (p, a, b) => clamp((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const isMobile = () => innerWidth < 768;
/*FILMS*/

/* ---------- Each piece: Alliance's own job photo first, large; it is swept away to the right as the film takes over;
   the film opens the equipment with scroll (no holds); then each part is named in turn while the film rests on its last frame.
   Points are plain dots with a thin rule, placed from the part positions in FILMS.json (last frame). ---------- */
const units = $$('.unit').map((u) => {
  const filmEl = $('.film', u), F = filmEl._film;
  return { u, st: $('.ustage', u), F, filmEl, job: $('.ujob', u), intro: $('.uintro', u), parts: $$('.uparts li', u), pts: $('.upts', u), trk: $('.utrk u', u), stills: $$('.film > img', u), geo: u.dataset.unit === 'geo', k: -1, pk: '' };
});
function partPos(U) {
  const parts = U.F && U.F.info && U.F.info.parts; if (!parts) return [];
  const ent = Array.isArray(parts) ? parts.map((e) => [e.name || e.part || e.label, e]) : Object.entries(parts);
  const pick = (o, ph) => { if (!o) return null; if (Array.isArray(o)) return o; const k = ph ? (o.m || o.phone || o.mobile) : (o.d || o.full || o.desktop); if (k) return Array.isArray(k) ? k : [k.x, k.y]; if (!ph && o.x != null) return [o.x, o.y]; if (ph && o.xm != null) return [o.xm, o.ym]; return null; };
  return U.parts.map((li) => { const re = new RegExp(li.dataset.m, 'i'); const hit = ent.find(([n]) => re.test(String(n))); return hit ? { d: pick(hit[1], false), m: pick(hit[1], true) } : null; });
}
function unitPoints(U) {
  const pos = partPos(U), key = pos.map((q) => q ? 1 : 0).join(''); if (key === U.pk) return; U.pk = key; U.pos = pos;
  U.pts.innerHTML = pos.map((q, i) => q ? `<div class="pt" data-i="${i}"><i class="dot"></i><i class="rule"></i><span class="mono">${String(i + 1).padStart(2, '0')}</span></div>` : '').join('');
  U.ptEls = $$('.pt', U.pts);
}
function placePoints(U) {
  if (!U.ptEls || !U.ptEls.length) return;
  const F = U.F, w = U.filmEl.clientWidth, h = U.filmEl.clientHeight, por = F.portrait();
  const fw = por ? 9 : 16, fh = por ? 16 : 9, s = Math.max(w / fw, h / fh), ox = (w - fw * s) * (por ? F.anchM : F.anch)[0], oy = (h - fh * s) * (por ? F.anchM : F.anch)[1];
  U.ptEls.forEach((el) => { const q = U.pos[+el.dataset.i], xy = por ? q.m : q.d; if (!xy) { el.style.display = 'none'; return; }
    el.style.transform = `translate(${(ox + xy[0] * fw * s).toFixed(1)}px,${(oy + xy[1] * fh * s).toFixed(1)}px)`; el.classList.toggle('l', xy[0] > .62); });
}
function unitUpdate(U, force) {
  const r = U.u.getBoundingClientRect(), vh = innerHeight; if (!force && (r.bottom < -vh * .3 || r.top > vh * 1.3)) return;
  const p = clamp(-r.top / (U.u.offsetHeight - U.st.offsetHeight)); if (!force && p === U.k) return; U.k = p;
  const mob = isMobile();
  // 1. the job photo, then swept to the right
  if (U.job) { const sw = io3(range(p, .07, .2)); U.job.style.transform = `translate(${(sw * innerWidth * 1.08).toFixed(1)}px,0) rotate(${(4 * sw).toFixed(2)}deg)`; U.job.style.visibility = sw >= 1 ? 'hidden' : 'visible'; }
  // 2. the film opens the equipment (geothermal: the meadow is alive first, then the camera sinks through the lawn)
  const fp = U.geo ? range(p, 0, .62) : range(p, .14, .56);
  if (U.F && U.F.ok) U.F.set(fp);
  else if (U.stills[1]) U.stills[1].style.opacity = fp.toFixed(3);
  // 3. the intro, then each part in turn (cross-fade with a little overlap; the active point darkens)
  const io = 1 - range(p, .5, .55); U.intro.style.opacity = io.toFixed(3); U.intro.style.visibility = io <= 0 ? 'hidden' : 'visible';
  const n = U.parts.length, a0 = .55, span = (1 - a0 - .03) / n; let act = -1;
  U.parts.forEach((li, i) => {
    const a = a0 + i * span, b = a + span + .012, tin = range(p, a, a + .02), tout = i === n - 1 ? 0 : range(p, b - .02, b), o = Math.min(tin, 1 - tout);
    li.style.opacity = o.toFixed(3); li.style.visibility = o <= 0 ? 'hidden' : 'visible';
    li.style.transform = `translate(0,${(14 * (1 - io3(tin)) - 14 * io3(tout)).toFixed(1)}px)`;
    if (o > .5) act = i;
  });
  U.pts.style.opacity = range(p, .5, .56).toFixed(3);
  if (U.ptEls) U.ptEls.forEach((el) => el.classList.toggle('on', +el.dataset.i === act));
  U.trk.style.transform = `scale(${p.toFixed(4)},1)`;
}
function layoutAll() { allFilms().forEach((f) => { if (f.state) f.size(); }); units.forEach((U) => { unitPoints(U); placePoints(U); unitUpdate(U, true); }); filmsNear(); }
let q = false;
const run = () => { q = false; units.forEach((U) => unitUpdate(U)); filmsNear(); };
addEventListener('scroll', () => { if (!q) { q = true; requestAnimationFrame(run); } }, { passive: true });
let rT; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(layoutAll, 60); });
addEventListener('films-changed', layoutAll); addEventListener('load', layoutAll);
layoutAll();
})();
