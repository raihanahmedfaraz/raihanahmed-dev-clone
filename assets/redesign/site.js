/* raihanahmed.dev — interactions */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mobile = () => innerWidth <= 760;

  /* ---------- glyphs fly out from behind the portrait ---------- */
  $$('.glyphs span').forEach((el, i, all) => {
    const a = (i / all.length) * Math.PI * 2 + Math.random() * 0.5;
    const r = 180 + Math.random() * 260;
    el.style.setProperty('--tx', Math.round(Math.cos(a) * r * 1.5) + 'px');
    el.style.setProperty('--ty', Math.round(Math.sin(a) * r * 0.8 - 40) + 'px');
    el.style.setProperty('--t', (9 + Math.random() * 6).toFixed(1) + 's');
    el.style.setProperty('--d', (-Math.random() * 12).toFixed(1) + 's');
  });

  /* ---------- stippled portrait that scatters from the cursor ---------- */
  const fig = $('.portrait');
  if (fig) {
    const img = $('.portrait-src', fig), cv = $('canvas', fig), ctx = cv.getContext('2d');
    let P = [], W = 0, H = 0, dpr = 1, mouse = { x: -1e4, y: -1e4 }, running = false, t0 = 0;
    const build = () => {
      const box = fig.getBoundingClientRect();
      H = box.height; W = H * img.naturalWidth / img.naturalHeight;
      if (W > box.width) { W = box.width; H = W * img.naturalHeight / img.naturalWidth; }
      if (!W || !H) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      const step = Math.max(2.4, W / 200), sw = Math.ceil(W / step), sh = Math.ceil(H / step);
      const off = document.createElement('canvas'); off.width = sw; off.height = sh;
      const o = off.getContext('2d', { willReadFrequently: true });
      o.drawImage(img, 0, 0, sw, sh);
      let data;
      try { data = o.getImageData(0, 0, sw, sh).data; } catch (e) { document.documentElement.classList.add('no-canvas'); cv.remove(); return; }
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
        const l = L[y * sw + x]; if (l >= 0.93) continue;
        const dark = Math.pow(1 - clamp((l - lo) / (hi - lo || 1)), 1.6);
        const fadeB = clamp((sh - y) / (sh * 0.18));      // bust dissolves at the bottom, like a print
        if (dark < 0.05 || Math.random() > dark * 1.05 * fadeB) continue;
        const hx = (x + Math.random() * 0.5) * step, hy = (y + Math.random() * 0.5) * step;
        const ang = Math.random() * Math.PI * 2, d = 160 + Math.random() * 380;
        P.push({ hx, hy, x: reduce ? hx : W / 2 + Math.cos(ang) * d, y: reduce ? hy : H * 0.4 + Math.sin(ang) * d,
          vx: 0, vy: 0, r: (0.5 + dark * 0.45) * step * 0.5, delay: Math.random() * 600, c: Math.random() < 0.01 });
      }
      t0 = performance.now(); kick();
    };
    const frame = (now) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      let moving = false; const R = Math.max(60, W * 0.15), R2 = R * R, acc = [];
      ctx.fillStyle = '#141C3A';
      for (const p of P) {
        if (now - t0 > p.delay) {
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < R2) { const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 2.4; p.vx += dx / d * f; p.vy += dy / d * f; }
          p.vx += (p.hx - p.x) * 0.06; p.vy += (p.hy - p.y) * 0.06; p.vx *= 0.8; p.vy *= 0.8; p.x += p.vx; p.y += p.vy;
          if (Math.abs(p.vx) + Math.abs(p.vy) > 0.03 || Math.abs(p.hx - p.x) > 0.3) moving = true;
        } else moving = true;
        if (p.c) { acc.push(p); continue; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = '#6E07F3';
      for (const p of acc) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.15, 0, 6.2832); ctx.fill(); }
      if (moving || mouse.x > -1e3) requestAnimationFrame(frame); else running = false;
    };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
    const setMouse = (cx, cy) => { const b = cv.getBoundingClientRect(); mouse.x = cx - b.left; mouse.y = cy - b.top; kick(); };
    cv.addEventListener('pointermove', e => setMouse(e.clientX, e.clientY));
    cv.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; kick(); });
    cv.addEventListener('pointerdown', e => {
      setMouse(e.clientX, e.clientY);
      for (const p of P) { const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy) || 1, R = W * 0.3; if (d < R) { p.vx += dx / d * (R - d) * 0.25; p.vy += dy / d * (R - d) * 0.25; } }
      if (e.pointerType !== 'mouse') setTimeout(() => { mouse.x = mouse.y = -1e4; }, 120);
    });
    if (img.complete && img.naturalWidth) build(); else img.addEventListener('load', build, { once: true });
    let rt, lastW = innerWidth;
    addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(build, 200); });
  }

  /* ---------- sliding pill highlight ---------- */
  const slider = (wrap, hl, items, getActive) => {
    const place = (el) => {
      items.forEach(x => x.classList.toggle('on', x === el));
      if (!el) { hl.style.opacity = 0; return; }
      hl.style.left = el.offsetLeft + 'px'; hl.style.width = el.offsetWidth + 'px'; hl.style.top = el.offsetTop + 'px'; hl.style.opacity = 1;
    };
    items.forEach(a => a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') place(a); }));
    wrap.addEventListener('pointerleave', () => place(getActive()));
    return place;
  };
  const nav = $('.nav'), navLinks = $$('.nav a');
  let activeNav = null;
  const placeNav = nav ? slider(nav, $('.nav-hl'), navLinks, () => activeNav) : () => {};
  // on inner pages, the current page's link stays highlighted
  const isPage = document.body.classList.contains('rd-page');
  if (isPage) {
    const here = location.pathname.replace(/index\.html$/, '');
    const key = document.body.dataset.nav;   // e.g. blog pages light up "Articles"
    activeNav = navLinks.find(l => !l.hash && (key ? l.pathname.replace(/index\.html$/, '').endsWith('/' + key)
      : l.pathname.replace(/index\.html$/, '') === here && here !== '/')) || null;
    const re = () => placeNav(activeNav);
    requestAnimationFrame(re); addEventListener('resize', re); document.fonts && document.fonts.ready.then(re);
  }

  /* ---------- work tabs ---------- */
  const tabs = $('.tabs');
  if (tabs) {
    const btns = $$('button', tabs), hl = $('.tab-hl', tabs), panels = $$('.wgrid');
    let cur = btns[0];
    const place = slider(tabs, hl, btns, () => cur);
    btns.forEach(b => b.addEventListener('click', () => {
      if (b === cur) return;
      cur = b; btns.forEach(x => x.setAttribute('aria-selected', x === b));
      panels.forEach(p => { const on = p.dataset.panel === b.dataset.tab; p.hidden = !on; p.classList.remove('enter'); if (on) { void p.offsetWidth; p.classList.add('enter'); } });
      place(b);
    }));
    tabs.addEventListener('keydown', e => {
      const i = btns.indexOf(document.activeElement); if (i < 0) return;
      const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return;
      const nb = btns[(i + n + btns.length) % btns.length]; nb.focus(); nb.click();
    });
    const re = () => place(cur);
    requestAnimationFrame(re); addEventListener('resize', re); document.fonts && document.fonts.ready.then(re);
  }

  /* ---------- blur-in reveals ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px', threshold: 0.15 });
  if (document.body.classList.contains('rd-page') && !reduce)
    $$('.elementor-widget-heading, .elementor-widget-image, .elementor-widget-icon-box, .elementor-widget-button, .elementor-post, .elementor-widget-text-editor')
      .filter(el => el.getBoundingClientRect().top > innerHeight * 0.9)
      .forEach(el => el.classList.add('rd-bl'));
  $$('.bl, .funnel, .rd-bl').forEach(el => io.observe(el));

  /* ---------- process notes: scattered and tidy positions ---------- */
  const notes = $$('.k-notes .sticky');
  const layoutNotes = () => notes.forEach((n, k) => {
    const m = mobile(), cols = m ? 2 : 3;
    n.style.setProperty('--sx', [6, 52, 30, 64, 8, 40][k % 6] + (m ? -4 : 0));
    n.style.setProperty('--sy', [8, 6, 34, 44, 58, 70][k % 6]);
    n.style.setProperty('--sr', [-7, 5, -3, 8, 4, -6][k % 6]);
    n.style.setProperty('--gx', m ? 3 + (k % cols) * 49 : 4 + (k % cols) * 32.5);
    n.style.setProperty('--gy', m ? 4 + Math.floor(k / cols) * 32 : 10 + Math.floor(k / cols) * 42);
  });
  layoutNotes(); addEventListener('resize', layoutNotes);

  /* ---------- count-up in dashboard ---------- */
  const num = $('.num');
  const setNum = (t) => { if (num) num.textContent = Math.round(+num.dataset.to * clamp(t)).toLocaleString('en-US'); };

  /* ---------- scroll engine ---------- */
  const hero = $('.hero'), proc = $('.process'), bio = $('.bio'), bioLines = $$('.bio .ln');
  const stepEls = $$('.si'), lineEls = $$('.sl'), scenes = $$('.scene'), caps = $$('.cap');
  const header = $('.top');
  const sections = navLinks.map(a => a.hash && $(a.hash)).filter(Boolean);
  let lastY = scrollY, ticking = false, lastStep = -1;

  const onScroll = () => {
    ticking = false;
    const vh = innerHeight, y = scrollY;
    if (hero) { const r = hero.getBoundingClientRect(); hero.style.setProperty('--p', clamp(-r.top / (r.height - vh)).toFixed(4)); }
    if (bio) {
      const b = bio.getBoundingClientRect();
      const prog = clamp((vh * 0.8 - b.top) / (b.height + vh * 0.2));
      const lit = reduce ? bioLines.length : Math.floor(prog * (bioLines.length + 0.6));
      bioLines.forEach((l, i) => l.classList.toggle('lit', i < lit));
    }
    if (proc) {
      const r = proc.getBoundingClientRect(), n = scenes.length;
      const p = clamp(-r.top / (r.height - vh)), f = p * n, i = Math.min(n - 1, Math.floor(f));
      const t = reduce ? 1 : clamp((f - i) * 1.6 - 0.05);
      proc.style.setProperty('--t', t.toFixed(3));
      if (i !== lastStep) {
        lastStep = i;
        scenes.forEach((s, k) => s.classList.toggle('on', k === i));
        caps.forEach((s, k) => s.classList.toggle('on', k === i));
        stepEls.forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.toggle('done', k < i); });
      }
      lineEls.forEach((l, k) => l.style.setProperty('--f', k < i ? 1 : k === i ? t : 0));
      if (scenes[i] && scenes[i].classList.contains('k-growth')) setNum(t * 1.2);
    }
    let tone = 'white';
    if (proc) { const r = proc.getBoundingClientRect(); if (r.top < vh * 0.15 && r.bottom > vh * 0.6) tone = 'lav'; }
    if (document.body.dataset.tone !== tone) document.body.dataset.tone = tone;
    if (header && !header.classList.contains('open')) {
      if (y > lastY + 2 && y > 160) header.classList.add('hide');
      else if (y < lastY - 2 || y < 160) header.classList.remove('hide');
    }
    lastY = y;
    let a = null;
    sections.forEach(s => { const r = s.getBoundingClientRect(); if (r.top < vh * 0.45 && r.bottom > vh * 0.45) a = navLinks.find(l => l.hash === '#' + s.id); });
    if (!isPage && a !== activeNav) { activeNav = a; if (nav && !nav.matches(':hover')) placeNav(a); }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- mobile menu ---------- */
  const bg = $('.burger');
  if (bg) {
    bg.addEventListener('click', () => { const o = header.classList.toggle('open'); bg.setAttribute('aria-expanded', o); });
    navLinks.forEach(a => a.addEventListener('click', () => { header.classList.remove('open'); bg.setAttribute('aria-expanded', false); }));
  }

  /* ---------- play board: drag, drop, tidy ---------- */
  const pile = $('.pile'), tidy = $('.tidy');
  if (pile) {
    const items = $$('.it', pile);
    let z = 5;
    if (mobile()) {                                   // narrow screens: a looser pile that fits
      const pos = [[4, 6, -8], [50, 8, 6], [26, 25, -3], [4, 47, 4], [24, 60, -4], [10, 73, 3]];
      items.forEach((el, i) => { const q = pos[i % pos.length]; el.style.setProperty('--x', q[0]); el.style.setProperty('--y', q[1]); el.style.setProperty('--r', q[2] + 'deg'); });
    }
    const home = el => { el.style.setProperty('--x', el.dataset.x); el.style.setProperty('--y', el.dataset.y); el.style.setProperty('--r', el.dataset.r); };
    items.forEach(el => {
      const cs = getComputedStyle(el);
      el.dataset.x = cs.getPropertyValue('--x').trim(); el.dataset.y = cs.getPropertyValue('--y').trim(); el.dataset.r = cs.getPropertyValue('--r').trim();
      let sx, sy, ox, oy, moved = false, id = null;
      el.addEventListener('pointerdown', e => {
        if (e.button) return;
        id = e.pointerId; el.setPointerCapture(id); moved = false;
        const b = pile.getBoundingClientRect();
        sx = e.clientX; sy = e.clientY; ox = el.offsetLeft / b.width * 100; oy = el.offsetTop / b.height * 100;
        el.classList.add('drag'); el.style.zIndex = ++z;
      });
      el.addEventListener('pointermove', e => {
        if (e.pointerId !== id) return;
        const b = pile.getBoundingClientRect(), dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
        const maxX = 100 - el.offsetWidth / b.width * 100, maxY = 100 - el.offsetHeight / b.height * 100;
        el.style.setProperty('--x', clamp(ox + dx / b.width * 100, 0, maxX));
        el.style.setProperty('--y', clamp(oy + dy / b.height * 100, 7, maxY));
        el.style.setProperty('--r', clamp(dx * 0.05, -12, 12) + 'deg');
      });
      const up = e => {
        if (e.pointerId !== id) return; id = null; el.classList.remove('drag');
        if (moved) { el.style.setProperty('--r', (Math.random() * 10 - 5).toFixed(1) + 'deg'); if (tidy) tidy.setAttribute('aria-pressed', 'false'); }
      };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      el.addEventListener('click', e => { if (moved) e.preventDefault(); });
    });
    if (tidy) tidy.addEventListener('click', () => {
      const on = tidy.getAttribute('aria-pressed') !== 'true';
      tidy.setAttribute('aria-pressed', on);
      if (!on) { items.forEach(home); return; }
      const m = mobile(), books = items.filter(i => i.classList.contains('book')), qs = items.filter(i => !i.classList.contains('book'));
      books.forEach((el, i) => { el.style.setProperty('--x', m ? 4 + (i % 2) * 50 : 10 + i * 28); el.style.setProperty('--y', m ? 8 + Math.floor(i / 2) * 32 : 11); el.style.setProperty('--r', '0deg'); });
      qs.forEach((el, i) => { el.style.setProperty('--x', m ? 14 : 3 + i * 32.5); el.style.setProperty('--y', m ? 70 + i * 2 : 60); el.style.setProperty('--r', '0deg'); });
    });
  }

  /* ---------- world clocks ---------- */
  const clocks = $$('.clock');
  const tick = () => clocks.forEach(c => {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: c.dataset.tz, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      const h = +parts.find(p => p.type === 'hour').value % 24, m = +parts.find(p => p.type === 'minute').value;
      $('.ck-t', c).textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
      const awake = h >= 9 && h < 18, s = $('.ck-s', c);
      s.classList.toggle('off', !awake); $('em', s).textContent = awake ? 'working hours' : (h >= 22 || h < 7) ? 'asleep' : 'off the clock';
      $('.ck-bar', c).style.setProperty('--h', ((h + m / 60) / 24).toFixed(3));
    } catch (e) {}
  });
  tick(); setInterval(tick, 20000);
})();
