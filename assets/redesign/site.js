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

  /* the stippled portrait lives in play.js */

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
    n.style.setProperty('--sx', m ? Math.min([6, 52, 30, 64, 8, 40][k % 6], 51) : [6, 52, 30, 64, 8, 40][k % 6]);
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

  /* the menu lives in play.js */

  /* ---------- play board: drag, drop, tidy ---------- */
  const pile = $('.pile'), tidy = $('.tidy');
  if (pile) {
    const items = $$('.it', pile);
    let z = 5;
    // narrow screens: lay the pile out so nothing hides anything else, and grow the board to fit
    const board = pile.closest('.play-board');
    const layoutMobile = (flat) => {
      if (!mobile()) { if (board) board.style.height = ''; return; }
      const W = pile.clientWidth, gap = 14;
      const books = items.filter(i => i.classList.contains('book')), qs = items.filter(i => !i.classList.contains('book'));
      const spots = [];
      let y = 64;
      for (let i = 0; i < books.length; i += 2) {
        const row = books.slice(i, i + 2), h = Math.max(...row.map(b => b.offsetHeight));
        row.forEach((b, k) => spots.push([b, row.length === 1 ? (W - b.offsetWidth) / 2 : (k ? W * 0.52 : W * 0.04), y + (k ? 10 : 0), [-4, 3, -2][(i + k) % 3]]));
        y += h + 10 + gap;
      }
      qs.forEach((q, i) => { spots.push([q, (W - q.offsetWidth) / 2 + (i % 2 ? 8 : -8), y, [-1.5, 1.5, -1][i % 3]]); y += q.offsetHeight + gap; });
      const H = y + 10;
      if (board) board.style.height = H + 'px';
      spots.forEach(([el, x, top, r]) => {
        el.style.setProperty('--x', (x / W * 100).toFixed(2)); el.style.setProperty('--y', (top / H * 100).toFixed(2));
        el.style.setProperty('--r', (flat ? 0 : r) + 'deg');
        el.dataset.x = el.style.getPropertyValue('--x'); el.dataset.y = el.style.getPropertyValue('--y'); el.dataset.r = (flat ? 0 : r) + 'deg';
      });
    };
    layoutMobile();
    if (document.fonts) document.fonts.ready.then(() => layoutMobile(tidy && tidy.getAttribute('aria-pressed') === 'true'));
    let lw = innerWidth;
    addEventListener('resize', () => { if (innerWidth !== lw) { lw = innerWidth; layoutMobile(tidy && tidy.getAttribute('aria-pressed') === 'true'); } });
    const home = el => { el.style.setProperty('--x', el.dataset.x); el.style.setProperty('--y', el.dataset.y); el.style.setProperty('--r', el.dataset.r); };
    items.forEach(el => {
      const cs = getComputedStyle(el);
      if (!el.dataset.x) { el.dataset.x = cs.getPropertyValue('--x').trim(); el.dataset.y = cs.getPropertyValue('--y').trim(); el.dataset.r = cs.getPropertyValue('--r').trim(); }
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
      if (mobile()) { layoutMobile(on); return; }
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
