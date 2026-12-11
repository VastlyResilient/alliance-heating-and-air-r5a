/* ---------- 3. Chapter films: a framed picture opens to full screen as it arrives and its film plays with scroll
   (heat-a, cool-a, special-a); then it frosts over and carries the giant word (letters rise in a 55ms stagger).
   Until a film lands, its keyframe still stands in, unmoved. All of it follows scroll and reverses. ---------- */
const curtains = $$('.curtain').map((c) => {
  const w = c.querySelector('.cword'); const word = w.getAttribute('aria-label').toUpperCase();
  w.innerHTML = [...word].map((ch, i) => `<span class="l" aria-hidden="true" style="--i:${i}">${ch}</span>`).join('');
  const filmEl = c.querySelector('.pc-win .film');
  return { c, w, st: '', stage: c.querySelector('.cstage'), win: c.querySelector('.pc-win'), imgs: [...$$('.pc-win > img', c), ...(filmEl ? [filmEl] : [])], filmEl, fr: c.querySelector('.pc-win .fr'), two: c.querySelector('.pc-win .two'), shade: c.querySelector('.pc-shade'), tags: $$('.pc-tag', c), k: '' };
});
function setWord(o, st) {
  if (st === o.st) return; o.st = st;
  o.w.classList.toggle('in', st === 'in'); o.w.classList.toggle('out', st === 'out');
  // Chrome can drop a class-triggered transition: if no letter started moving, replay the class
  if (st === 'in') requestAnimationFrame(() => requestAnimationFrame(() => {
    if (o.st !== st || !o.w.getAnimations) return;
    if (!o.w.getAnimations({ subtree: true }).length) { const tr = getComputedStyle(o.w.querySelector('.l')).transform; if (tr !== 'none' && !/matrix\(1, 0, 0, 1, 0, 0\)/.test(tr)) { o.w.classList.remove('in'); void o.w.offsetWidth; o.w.classList.add('in'); } }
  }));
}
function curtainUpdate() {
  const vh = innerHeight;
  curtains.forEach((o) => {
    const r = o.c.getBoundingClientRect();
    if (r.bottom < -80 || r.top > vh + 80) { const st = r.top > vh ? 'pre' : 'out'; if (st !== o.st) { o.st = st; o.w.classList.toggle('in', false); o.w.classList.toggle('out', st === 'out'); } return; }
    const span = o.c.offsetHeight - o.stage.offsetHeight, p = clamp(-r.top / span), e = clamp(1 - r.top / vh);
    const k = 1 - ioCubic(range(e, .2, 1)), W = o.stage.clientWidth, H = o.stage.clientHeight;
    const ix = (isMobile() ? 30 : W * .16) * k, iy = (H * .15) * k;
    const clip = k > .002 ? `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px ${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${(18 * k).toFixed(1)}px)` : 'none';
    /* round 5 pacing: the film plays over the first 42% of a long runway, frosts, and the giant word then stays for about half of it
       (at least 120vh on every screen). Only a film is pushed in; a stand-in still stays still. */
    const live = !!(o.filmEl && o.filmEl._film && o.filmEl._film.ok);
    const sc = live ? (1.08 - .08 * clamp(e * .5 + p * 1.2)).toFixed(4) : '1';
    const fp = range(p, 0, .42);
    let f = range(p, .40, .50) * (1 - range(p, .965, 1));
    const t2 = o.two && !live ? range(p, .08, .4) : 0;
    const key = clip + sc + f.toFixed(3) + t2.toFixed(3) + fp.toFixed(4); if (key !== o.k) {
      o.k = key;
      o.win.style.clipPath = o.win.style.webkitClipPath = clip;
      o.imgs.forEach((im) => { im.style.transform = `scale(${sc})`; });
      o.fr.style.opacity = f.toFixed(3); o.shade.style.opacity = f.toFixed(3);
      if (o.two) o.two.style.opacity = t2.toFixed(3);
      o.tags.forEach((t) => { t.style.opacity = f.toFixed(3); });
      if (o.filmEl && o.filmEl._film) o.filmEl._film.set(fp);
    }
    setWord(o, p < .46 ? 'pre' : p < .985 ? 'in' : 'out');
  });
}
