/* raihanahmed.dev redesign — interactions */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- floating glyphs: scatter around the portrait ---------- */
  $$('.glyphs span').forEach((el, i, all) => {
    const a = (i / all.length) * Math.PI * 2 + Math.random() * 0.4;
    const rx = 40 + Math.random() * 10, ry = 38 + Math.random() * 10;
    el.style.setProperty('--x', (50 + Math.cos(a) * rx).toFixed(1) + '%');
    el.style.setProperty('--y', (48 + Math.sin(a) * ry).toFixed(1) + '%');
    el.style.setProperty('--t', (9 + Math.random() * 8).toFixed(1) + 's');
    el.style.setProperty('--dl', (Math.random() * 9).toFixed(1) + 's');
    el.style.setProperty('--dx', ((Math.random() - 0.5) * 40).toFixed(0) + 'px');
  });

  /* ---------- stippled portrait that scatters from the cursor ---------- */
  const fig = $('.portrait');
  if (fig) {
    const img = $('.portrait-src', fig), cv = $('canvas', fig), ctx = cv.getContext('2d');
    let P = [], W = 0, H = 0, dpr = 1, mouse = { x: -1e4, y: -1e4 }, running = false, t0 = 0;

    const build = () => {
      const box = fig.getBoundingClientRect();
      H = box.height; W = H * img.naturalWidth / img.naturalHeight;
      if (!W || !H) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      const step = Math.max(2.6, W / 190);           // dot spacing in CSS px
      const sw = Math.ceil(W / step), sh = Math.ceil(H / step);
      const off = document.createElement('canvas'); off.width = sw; off.height = sh;
      const o = off.getContext('2d', { willReadFrequently: true });
      o.drawImage(img, 0, 0, sw, sh);
      let data;
      try { data = o.getImageData(0, 0, sw, sh).data; } catch (e) { document.documentElement.classList.add('no-canvas'); cv.remove(); return; }
      // luminance with transparent treated as white, then stretch contrast over the subject
      const L = new Float32Array(sw * sh), sub = [];
      for (let i = 0; i < sw * sh; i++) {
        const k = i * 4, a = data[k + 3] / 255;
        const l = 1 - (1 - (0.3 * data[k] + 0.59 * data[k + 1] + 0.11 * data[k + 2]) / 255) * a;
        L[i] = l; if (l < 0.93) sub.push(l);
      }
      sub.sort((m, n) => m - n);
      const lo = sub[Math.floor(sub.length * 0.03)] || 0, hi = sub[Math.floor(sub.length * 0.97)] || 1;
      P = [];
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        const l = L[y * sw + x];
        if (l >= 0.93) continue;
        const n = Math.min(1, Math.max(0, (l - lo) / (hi - lo || 1)));
        const dark = Math.pow(1 - n, 1.6);
        if (dark < 0.05 || Math.random() > dark * 1.05) continue;
        const hx = (x + Math.random() * 0.5) * step, hy = (y + Math.random() * 0.5) * step;
        const ang = Math.random() * Math.PI * 2, d = 200 + Math.random() * 400;
        P.push({ hx, hy, x: reduce ? hx : W / 2 + Math.cos(ang) * d, y: reduce ? hy : H / 2 + Math.sin(ang) * d,
          vx: 0, vy: 0, r: (0.5 + dark * 0.45) * step * 0.5, delay: Math.random() * 500, accent: Math.random() < 0.008 });
      }
      t0 = performance.now(); kick();
    };

    const frame = (now) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      let moving = false;
      const R = Math.max(60, W * 0.14), R2 = R * R;
      ctx.fillStyle = '#16151a';
      const acc = [];
      for (const p of P) {
        if (now - t0 > p.delay) {
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < R2) { const f = (1 - Math.sqrt(d2) / R) * 2.4, d = Math.sqrt(d2) || 1; p.vx += dx / d * f; p.vy += dy / d * f; }
          p.vx += (p.hx - p.x) * 0.06; p.vy += (p.hy - p.y) * 0.06;
          p.vx *= 0.8; p.vy *= 0.8; p.x += p.vx; p.y += p.vy;
          if (Math.abs(p.vx) + Math.abs(p.vy) > 0.03 || Math.abs(p.hx - p.x) > 0.3) moving = true;
        } else moving = true;
        if (p.accent) { acc.push(p); continue; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = '#6d28ff';
      for (const p of acc) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.1, 0, 6.2832); ctx.fill(); }
      if (moving || mouse.x > -1e3) requestAnimationFrame(frame); else running = false;
    };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

    const setMouse = (cx, cy) => { const b = cv.getBoundingClientRect(); mouse.x = cx - b.left; mouse.y = cy - b.top; kick(); };
    cv.addEventListener('pointermove', e => setMouse(e.clientX, e.clientY));
    cv.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; kick(); });
    cv.addEventListener('pointerdown', e => {                      // tap = little burst
      setMouse(e.clientX, e.clientY);
      for (const p of P) { const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy) || 1; if (d < W * 0.3) { p.vx += dx / d * (W * 0.3 - d) * 0.25; p.vy += dy / d * (W * 0.3 - d) * 0.25; } }
      if (e.pointerType !== 'mouse') setTimeout(() => { mouse.x = mouse.y = -1e4; }, 120);
    });
    const go = () => build();
    if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
    let rt, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(build, 200); });
  }

  /* ---------- sliding pill highlight (nav + tabs) ---------- */
  const slider = (wrap, hl, items, getActive) => {
    const place = (el) => {
      if (!el) { hl.style.opacity = 0; return; }
      hl.style.left = el.offsetLeft + 'px'; hl.style.width = el.offsetWidth + 'px'; hl.style.top = el.offsetTop + 'px';
      hl.style.height = el.offsetHeight + 'px'; hl.style.bottom = 'auto'; hl.style.opacity = 1;
    };
    items.forEach(a => a.addEventListener('pointerenter', () => { items.forEach(x => x.classList.toggle('on', x === a)); place(a); }));
    wrap.addEventListener('pointerleave', () => { const a = getActive(); items.forEach(x => x.classList.toggle('on', x === a)); place(a); });
    return place;
  };

  const nav = $('.nav'), navLinks = $$('.nav a');
  let activeNav = null;
  const placeNav = nav && slider(nav, $('.nav-hl'), navLinks, () => activeNav);

  /* ---------- tabs ---------- */
  const tabs = $('.tabs');
  if (tabs) {
    const btns = $$('button', tabs), hl = $('.tab-hl', tabs), panels = $$('.work-grid');
    let cur = btns[0];
    const place = slider(tabs, hl, btns, () => cur);
    btns.forEach(b => b.addEventListener('click', () => {
      if (b === cur) return;
      cur = b; btns.forEach(x => x.setAttribute('aria-selected', x === b));
      panels.forEach(p => {
        const on = p.dataset.panel === b.dataset.tab;
        p.hidden = !on; p.classList.remove('enter');
        if (on) { void p.offsetWidth; p.classList.add('enter'); }
      });
      place(b);
    }));
    tabs.addEventListener('keydown', e => {
      const i = btns.indexOf(document.activeElement); if (i < 0) return;
      const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return;
      const nb = btns[(i + n + btns.length) % btns.length]; nb.focus(); nb.click();
    });
    requestAnimationFrame(() => place(cur));
    addEventListener('resize', () => place(cur));
    document.fonts && document.fonts.ready.then(() => place(cur));
  }

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------- scroll: bio scrub, tone, header, active nav ---------- */
  const bioLines = $$('.bio .ln'), bio = $('.bio');
  const toned = $$('[data-tone]').filter(s => s !== document.body);
  const header = $('.top');
  const sections = navLinks.map(a => a.hash && $(a.hash)).filter(Boolean);
  let lastY = scrollY, ticking = false;

  const onScroll = () => {
    ticking = false;
    const vh = innerHeight, y = scrollY;
    if (bio && !reduce) {
      const b = bio.getBoundingClientRect();
      const prog = Math.min(1, Math.max(0, (vh * 0.82 - b.top) / (b.height + vh * 0.25)));
      const lit = Math.round(prog * bioLines.length * 1.08);
      bioLines.forEach((l, i) => l.classList.toggle('lit', i < lit));
    }
    let tone = 'paper';
    for (const s of toned) { const r = s.getBoundingClientRect(); if (r.top < vh * 0.55 && r.bottom > vh * 0.45) tone = s.dataset.tone; }
    if (document.body.dataset.tone !== tone) document.body.dataset.tone = tone;
    if (header && !header.classList.contains('open')) header.classList.toggle('hide', y > lastY && y > 300);
    lastY = y;
    if (nav) {
      let a = null;
      sections.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top < vh * 0.5 && r.bottom > vh * 0.3) a = navLinks.find(l => l.hash === '#' + s.id); });
      if (a !== activeNav && !nav.matches(':hover')) { activeNav = a; navLinks.forEach(x => x.classList.toggle('on', x === a)); placeNav(a); }
      activeNav = a;
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- mobile menu ---------- */
  const mb = $('.menu-btn');
  if (mb) {
    mb.addEventListener('click', () => { const o = header.classList.toggle('open'); mb.setAttribute('aria-expanded', o); });
    navLinks.forEach(a => a.addEventListener('click', () => { header.classList.remove('open'); mb.setAttribute('aria-expanded', false); }));
  }

  /* ---------- magnetic button ---------- */
  if (!reduce && matchMedia('(pointer:fine)').matches) $$('.magnet').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
})();
