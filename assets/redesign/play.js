/* raihanahmed.dev — playful bits: stippled portraits, toys, mega menu, boops */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* =========================================================
     Stippled portrait: an image redrawn as dots you can push,
     scatter, recolour, reshape and drop.
     ========================================================= */
  const PALETTES = [
    { name: 'Ink', base: ['#141C3A'], accent: '#6E07F3' },
    { name: 'Purple', base: ['#6E07F3'], accent: '#5BE9B9' },
    { name: 'Duotone', base: ['#8f5cf7', '#6E07F3', '#141C3A'], accent: '#5BE9B9', tone: true },
    { name: 'Mint', base: ['#5BE9B9', '#2fc493', '#0f6b52'], accent: '#6E07F3', tone: true },
    { name: 'Party', base: ['#6E07F3', '#5BE9B9', '#141C3A', '#a46bff'], accent: '#6E07F3' }
  ];
  const SHAPES = ['Dots', 'Squares', 'Diamonds', 'Rings'];

  class Stipple {
    constructor(box, img, opts = {}) {
      this.box = box; this.img = img; this.align = opts.align || 'center'; this.pad = opts.pad ?? 40;
      this.density = opts.density || 165;
      this.cv = opts.canvas || document.createElement('canvas');
      if (!this.cv.parentNode) box.appendChild(this.cv);
      this.ctx = this.cv.getContext('2d');
      this.P = []; this.mouse = { x: -1e4, y: -1e4 }; this.running = false;
      this.pal = 0; this.shape = 0; this.gravity = false;
      const mv = e => this.setMouse(e.clientX, e.clientY);
      this.cv.addEventListener('pointermove', mv);
      this.cv.addEventListener('pointerleave', () => { this.mouse.x = this.mouse.y = -1e4; this.kick(); });
      this.cv.addEventListener('pointerdown', e => {
        this.setMouse(e.clientX, e.clientY); this.burst(this.mouse.x, this.mouse.y, 0.3);
        if (e.pointerType !== 'mouse') setTimeout(() => { this.mouse.x = this.mouse.y = -1e4; }, 140);
      });
      addEventListener('scroll', () => { if (this.mouse.x > -1e3) { this.mouse.x = this.mouse.y = -1e4; this.kick(); } }, { passive: true });
      const go = () => this.build();
      if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
      let rt, lastW = innerWidth;
      addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(go, 200); });
    }
    build() {
      const { img, cv, box, pad } = this, b = box.getBoundingClientRect();
      // the canvas is a little larger than the picture, so dots pushed past its edge never get cut off
      const bw = b.width - pad * 2, bh = b.height - pad;
      let W = bw, H = W * img.naturalHeight / img.naturalWidth;
      if (H > bh) { H = bh; W = H * img.naturalWidth / img.naturalHeight; }
      if (!W || !H || W < 0 || H < 0) return;
      this.W = W; this.H = H;
      const dpr = this.dpr = Math.min(devicePixelRatio || 1, 2);
      const CW = W + pad * 2, CH = H + pad;
      cv.width = Math.round(CW * dpr); cv.height = Math.round(CH * dpr); cv.style.width = CW + 'px'; cv.style.height = CH + 'px';
      // halftone grid: one dot per cell, rows offset like a print screen
      const cap = innerWidth < 760 ? 9000 : 16000;   // keep phones smooth
      const s = this.s = Math.max(innerWidth < 760 ? 3.3 : 2.8, W / this.density, Math.sqrt(W * H * 0.62 / cap));
      const rowH = s * 0.866, sw = Math.ceil(W / s) + 1, sh = Math.ceil(H / rowH) + 1;
      const S = 3, ow = Math.ceil(W / s * S), oh = Math.ceil(H / rowH * S);   // supersample each cell 3x3 for smooth tones
      const off = document.createElement('canvas'); off.width = ow; off.height = oh;
      const o = off.getContext('2d', { willReadFrequently: true });
      o.drawImage(img, 0, 0, ow, oh);
      let data;
      try { data = o.getImageData(0, 0, ow, oh).data; } catch (e) { box.classList.add('no-canvas'); cv.remove(); return; }
      // does the picture have a cut-out background?
      let transparent = 0;
      for (let i = 3; i < data.length; i += 4 * 7) if (data[i] < 20) transparent++;
      const cutout = transparent > data.length / (4 * 7) * 0.05;
      const sample = (cx, cy) => {         // average luminance and coverage of a cell
        let l = 0, a = 0, n = 0;
        const x0 = Math.floor(cx * ow / W - S / 2), y0 = Math.floor(cy * oh / H - S / 2);
        for (let y = y0; y < y0 + S; y++) for (let x = x0; x < x0 + S; x++) {
          if (x < 0 || y < 0 || x >= ow || y >= oh) { n++; continue; }
          const k = (y * ow + x) * 4, al = data[k + 3] / 255;
          l += (0.3 * data[k] + 0.59 * data[k + 1] + 0.11 * data[k + 2]) / 255 * al + (1 - al); a += al; n++;
        }
        return [l / n, a / n];
      };
      const cells = [];
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
        const cx = (i + (j % 2 ? 0.5 : 0)) * s, cy = j * rowH + rowH / 2;
        if (cx > W + s / 2 || cy > H) continue;
        const [l, a] = sample(cx, cy);
        if (cutout ? a < 0.45 : l > 0.93) continue;
        cells.push([cx, cy, l, a]);
      }
      // stretch the tones so the darkest and lightest parts of the subject use the full range
      const ls = cells.map(c => c[2]).sort((m, n) => m - n);
      const lo = ls[Math.floor(ls.length * 0.02)] || 0, hi = ls[Math.floor(ls.length * 0.985)] || 1;
      this.P = [];
      for (const [cx, cy, l, a] of cells) {
        const t = Math.pow(1 - clamp((l - lo) / (hi - lo || 1)), 1.15);   // 0 light .. 1 dark
        const edge = a < 0.95 ? 0.12 : 0;                                    // a crisper outline
        const r = s * 0.5 * clamp(0.2 + 0.86 * Math.sqrt(t) + edge, 0.2, 1.04);
        const hx = cx + rnd(-0.12, 0.12) * s, hy = cy + rnd(-0.12, 0.12) * s;
        const ang = Math.random() * Math.PI * 2, d = 160 + Math.random() * 380;
        this.P.push({ hx, hy, x: reduce ? hx : W / 2 + Math.cos(ang) * d, y: reduce ? hy : H * 0.4 + Math.sin(ang) * d,
          vx: 0, vy: 0, r, t, delay: Math.random() * 700, c: t > 0.45 && Math.random() < 0.005, k: Math.random(), tx: 0, ty: 0 });
      }
      this.shrink = 1;
      if (this.gravity) this.planPile();
      this.t0 = performance.now(); this.kick();
    }
    /* where every dot lands when dropped: a soft mound across the whole width */
    planPile() {
      const { W, H, s, P } = this, n = P.length, g = s * 0.44, cols = Math.max(8, Math.floor(W / g));
      const w = []; let sum = 0;
      for (let i = 0; i < cols; i++) { const u = (i + 0.5) / cols * 2 - 1; const v = Math.pow(Math.max(0, 1 - u * u), 0.8) + 0.12; w.push(v); sum += v; }
      const order = [...P].sort((a, b) => a.hx - b.hx);
      let idx = 0;
      for (let i = 0; i < cols; i++) {
        const cnt = i === cols - 1 ? n - idx : Math.round(w[i] / sum * n);
        const col = order.slice(idx, idx + cnt).sort((a, b) => b.hy - a.hy);
        col.forEach((p, slot) => { p.tx = (i + 0.5) * g + (slot % 2 ? g / 2 : 0) + rnd(-0.2, 0.2) * g; p.ty = H - g * 0.5 - slot * g * 0.86; p.land = false; });
        idx += cnt;
      }
    }
    drop(on) {
      this.gravity = on;
      if (on) { this.planPile(); for (const p of this.P) { p.vy = rnd(-4, 0); p.vx = rnd(-1.5, 1.5); p.wait = (this.H - p.hy) * 1.2 + rnd(0, 120); p.start = performance.now(); } }
      else for (const p of this.P) { p.vy -= rnd(8, 18); p.vx += rnd(-3, 3); }
      this.kick();
    }
    setMouse(cx, cy) { const b = this.cv.getBoundingClientRect(); this.mouse.x = cx - b.left - this.pad; this.mouse.y = cy - b.top - this.pad; this.kick(); }
    burst(x, y, f = 0.3) {
      const R = this.W * 0.3;
      for (const p of this.P) { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1; if (d < R) { p.vx += dx / d * (R - d) * f; p.vy += dy / d * (R - d) * f; } }
      this.kick();
    }
    scatter() {
      for (const p of this.P) { const a = Math.random() * Math.PI * 2, s = rnd(10, 40); p.vx += Math.cos(a) * s; p.vy += Math.sin(a) * s - 6; }
      this.kick();
    }
    nextPalette() { this.pal = (this.pal + 1) % PALETTES.length; this.kick(true); return PALETTES[this.pal].name; }
    nextShape() { this.shape = (this.shape + 1) % SHAPES.length; this.kick(true); return SHAPES[this.shape]; }
    kick(redraw) { if (redraw) this.dirty = true; if (!this.running) { this.running = true; requestAnimationFrame(t => this.frame(t)); } }
    frame(now) {
      const { ctx, W, H, mouse } = this; if (!W) { this.running = false; return; }
      const pad = this.pad;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, pad * this.dpr, pad * this.dpr); ctx.clearRect(-pad, -pad, W + pad * 2, H + pad);
      let moving = false; const R = Math.max(60, W * 0.15), R2 = R * R;
      const pal = PALETTES[this.pal], shape = SHAPES[this.shape];
      const goal = this.gravity ? 0.44 : 1;
      this.shrink += (goal - this.shrink) * 0.08; if (Math.abs(goal - this.shrink) > 0.004) moving = true;
      const groups = new Map();
      for (const p of this.P) {
        if (now - this.t0 > p.delay) {
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < R2) { const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 2.4; p.vx += dx / d * f; p.vy += dy / d * f; p.land = false; }
          if (this.gravity && now - p.start > p.wait) {
            if (!p.land) {
              p.vy += 0.8 + p.k * 0.25; p.vx += (p.tx - p.x) * 0.012; p.vx *= 0.94; p.x += p.vx; p.y += p.vy;
              if (p.y >= p.ty) {
                p.y = p.ty;
                if (p.vy > 2.2) { p.vy *= -0.3; p.vx *= 0.6; } else { p.land = true; p.vy = 0; }
              }
              moving = true;
            } else {
              p.x += (p.tx - p.x) * 0.25; p.y += (p.ty - p.y) * 0.25; p.vx = p.vy = 0;
              if (Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 0.3) moving = true;
            }
          } else {
            // home spring (also used while a dot waits its turn to fall)
            p.vx += (p.hx - p.x) * 0.06; p.vy += (p.hy - p.y) * 0.06; p.vx *= 0.8; p.vy *= 0.8; p.x += p.vx; p.y += p.vy;
            if (this.gravity || Math.abs(p.vx) + Math.abs(p.vy) > 0.03 || Math.abs(p.hx - p.x) > 0.3) moving = true;
          }
        } else moving = true;
        const col = p.c ? pal.accent : pal.tone ? pal.base[Math.min(pal.base.length - 1, Math.floor(p.t * pal.base.length))] : pal.base[Math.floor(p.k * pal.base.length)];
        let g = groups.get(col); if (!g) groups.set(col, g = []); g.push(p);
      }
      const k = this.shrink;
      for (const [col, list] of groups) {
        ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.8, this.s * 0.18);
        ctx.beginPath();
        for (const p of list) {
          const r = (p.c ? p.r * 1.12 : p.r) * k;
          if (shape === 'Dots') { ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, 6.2832); }
          else if (shape === 'Squares') ctx.rect(p.x - r * 0.86, p.y - r * 0.86, r * 1.72, r * 1.72);
          else if (shape === 'Diamonds') { const q = r * 1.15; ctx.moveTo(p.x, p.y - q); ctx.lineTo(p.x + q, p.y); ctx.lineTo(p.x, p.y + q); ctx.lineTo(p.x - q, p.y); ctx.closePath(); }
          else { const q = Math.max(r * 0.9, 0.9); ctx.moveTo(p.x + q, p.y); ctx.arc(p.x, p.y, q, 0, 6.2832); }
        }
        if (shape === 'Rings') ctx.stroke(); else ctx.fill();
      }
      this.dirty = false;
      if (moving || mouse.x > -1e3) requestAnimationFrame(t => this.frame(t)); else this.running = false;
    }
  }

  /* toy bar: buttons with data-toy drive a Stipple */
  const wireToys = (bar, st, extra = {}) => {
    const say = (btn, txt) => { const s = $('.toy-v', btn); if (s) { s.textContent = txt; btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); } };
    bar.addEventListener('click', e => {
      const btn = e.target.closest('[data-toy]'); if (!btn) return;
      const t = btn.dataset.toy;
      if (t === 'scatter') { st.scatter(); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
      if (t === 'colour') say(btn, st.nextPalette());
      if (t === 'shape') say(btn, st.nextShape());
      if (t === 'drop') { const on = !st.gravity; st.drop(on); btn.setAttribute('aria-pressed', on); say(btn, on ? btn.dataset.on : btn.dataset.off); }
      if (t === 'photo' && extra.photo) extra.photo();
    });
  };

  /* homepage hero: the illustrated portrait (a drawing, not a photo) */
  const vwrap = $('.vp-hero .vp-wrap');
  if (vwrap) {
    const bar = $('.vtoys');
    const names = (bar?.dataset.palettes || 'Natural|Purple|Mint|Mono').split('|');
    const keys = ['natural', 'purple', 'mint', 'mono'];
    let pal = 0, dots = null;
    const hi = $('.hero .hi');
    const pop = btn => { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); };
    const hop = () => {
      vwrap.classList.remove('hop'); void vwrap.offsetWidth; vwrap.classList.add('hop');
      if (hi) { hi.classList.remove('waving'); void hi.offsetWidth; hi.classList.add('waving'); setTimeout(() => hi.classList.remove('waving'), 1600); }
    };
    vwrap.addEventListener('animationend', e => { if (e.target === vwrap) vwrap.classList.remove('hop'); });

    // cursor parallax: layers drift at different depths (desktop, motion allowed)
    if (fine && !reduce) {
      let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      const tick = () => {
        cx += (tx - cx) * 0.09; cy += (ty - cy) * 0.09;
        vwrap.style.setProperty('--mx', cx.toFixed(3)); vwrap.style.setProperty('--my', cy.toFixed(3));
        raf = (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) ? requestAnimationFrame(tick) : 0;
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
      addEventListener('pointermove', e => {
        if (vwrap.classList.contains('dotted')) return;
        const r = vwrap.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        tx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 0.9), -1, 1);
        ty = clamp((e.clientY - (r.top + r.height * 0.4)) / (r.height * 0.9), -1, 1);
        kick();
      }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });
    }

    // tap the drawing: it says hi
    vwrap.addEventListener('click', () => { if (!vwrap.classList.contains('dotted')) { boop(vwrap); hop(); } });

    const setDots = (on, btn) => {
      vwrap.classList.toggle('dotted', on);
      vwrap.style.setProperty('--mx', 0); vwrap.style.setProperty('--my', 0);
      if (btn) { btn.setAttribute('aria-pressed', on); const v = $('.toy-v', btn); if (v) v.textContent = on ? btn.dataset.on : btn.dataset.off; pop(btn); }
      if (on && !dots) {
        const img = new Image();
        img.src = vwrap.dataset.src;
        dots = new Stipple($('.vp-dots', vwrap), img, { align: 'bottom', pad: 24 });
      } else if (on) dots.build();
    };

    bar?.addEventListener('click', e => {
      const btn = e.target.closest('[data-vt]'); if (!btn) return;
      const t = btn.dataset.vt;
      if (t === 'colour') {
        if (vwrap.classList.contains('dotted')) { const v = $('.toy-v', btn); if (v) v.textContent = dots.nextPalette(); pop(btn); return; }
        pal = (pal + 1) % keys.length; vwrap.dataset.pal = keys[pal];
        const v = $('.toy-v', btn); if (v) v.textContent = names[pal] || keys[pal]; pop(btn);
      }
      if (t === 'shades') { const on = !vwrap.classList.contains('shades'); vwrap.classList.toggle('shades', on); btn.setAttribute('aria-pressed', on); pop(btn); }
      if (t === 'dots') setDots(!vwrap.classList.contains('dotted'), btn);
      if (t === 'wave') { pop(btn); if (vwrap.classList.contains('dotted')) dots?.scatter(); else hop(); }
    });
  }

  /* homepage hero portrait (photo fallback) */
  const hero = $('.portrait:not(.vp-hero)');
  if (hero) {
    const img = $('.portrait-src', hero), cv = $('canvas', hero);
    if (img && cv) {
      const st = new Stipple(hero, img, { canvas: cv, align: 'bottom', pad: 24 });
      const bar = $('.toys');
      if (bar) wireToys(bar, st);
    }
  }

  /* portrait cards on inner pages: tap "play" to turn the picture into dots */
  $$('[data-play]').forEach(card => {
    const img = $('img', card), btn = $('.play-btn', card), bar = $('.toys', card);
    if (!img || !btn) return;
    let st = null, wrap = null;
    const toPhoto = () => { card.classList.remove('dotted'); btn.setAttribute('aria-pressed', 'false'); };
    btn.addEventListener('click', () => {
      if (card.classList.contains('dotted')) { toPhoto(); return; }
      card.classList.add('dotted'); btn.setAttribute('aria-pressed', 'true');
      if (!st) {
        wrap = document.createElement('div'); wrap.className = 'dot-layer'; wrap.setAttribute('aria-hidden', 'true');
        card.insertBefore(wrap, bar || null);
        requestAnimationFrame(() => { st = new Stipple(wrap, img, { density: 150, pad: 16 }); if (bar) wireToys(bar, st, { photo: toPhoto }); });
      } else { st.build(); }
    });
  });

  /* =========================================================
     Boop: little pictures of Raihan react when you poke them
     ========================================================= */
  const lines = $$('#boop-lines span').map(s => s.textContent.trim()).filter(Boolean);
  const boopLines = lines.length ? lines : ['hi!', 'hey there 👋'];
  let bubble = null, bt;
  function boop(el) {
    el.classList.remove('booped'); void el.offsetWidth; el.classList.add('booped');
    if (!bubble) { bubble = document.createElement('span'); bubble.className = 'boop-bubble'; bubble.setAttribute('role', 'status'); document.body.appendChild(bubble); }
    const r = el.getBoundingClientRect();
    bubble.textContent = boopLines[Math.floor(Math.random() * boopLines.length)];
    bubble.style.left = clamp(r.left + r.width / 2, 70, innerWidth - 70) + 'px';
    bubble.style.top = Math.max(10, r.top - 12) + 'px';
    bubble.classList.remove('show'); void bubble.offsetWidth; bubble.classList.add('show');
    clearTimeout(bt); bt = setTimeout(() => bubble.classList.remove('show'), 1800);
  };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-boop]'); if (!el) return;
    if (el.closest('a')) return;           // pictures inside links just navigate
    boop(el);
  });
  // mark the bigger portraits of Raihan as boopable
  $$('.author img, .fme img, .pmeta-author img, .mark-ava').forEach(i => i.setAttribute('data-boop', ''));

  /* =========================================================
     Mega menu
     ========================================================= */
  const mega = $('#mega'), mbtn = $('.mbtn'), top = $('.top');
  if (mega && mbtn) {
    const html = document.documentElement;
    let open = false, lastFocus = null;
    const here = location.pathname.replace(/index\.html$/, '');
    $$('.mg-pg', mega).forEach(a => {
      const p = a.pathname.replace(/index\.html$/, '');
      if (p === here || (p !== '/' && here.startsWith(p)) || (document.body.dataset.nav && p.endsWith('/' + document.body.dataset.nav)))
        a.classList.add('here');
    });
    if (!$('.mg-pg.here', mega) && here === '/') $('.mg-pg', mega)?.classList.add('here');

    const setOrigin = () => {
      const r = mbtn.getBoundingClientRect();
      mega.style.setProperty('--ox', (r.left + r.width / 2) + 'px');
      mega.style.setProperty('--oy', (r.top + r.height / 2) + 'px');
    };
    const focusables = () => [mbtn, ...$$('a[href],button', mega)].filter(el => el.offsetParent !== null || el === mbtn);
    const show = () => {
      if (open) return; open = true; lastFocus = document.activeElement;
      setOrigin(); mega.hidden = false; void mega.offsetWidth;
      mega.classList.add('open'); top.classList.add('open', 'menu-on'); top.classList.remove('hide');
      html.classList.add('mg-lock'); mbtn.setAttribute('aria-expanded', 'true'); mbtn.setAttribute('aria-label', mbtn.querySelectorAll('.mb-l span')[1].textContent);
      placeStickers(); tick();
      setTimeout(() => $('.mg-pg', mega)?.focus({ preventScroll: true }), reduce ? 0 : 350);
    };
    const hide = (restore = true) => {
      if (!open) return; open = false;
      setOrigin(); mega.classList.remove('open'); mega.classList.add('closing');
      top.classList.remove('open', 'menu-on'); html.classList.remove('mg-lock');
      mbtn.setAttribute('aria-expanded', 'false'); mbtn.setAttribute('aria-label', mbtn.querySelectorAll('.mb-l span')[0].textContent);
      peek.classList.remove('on');
      setTimeout(() => { if (!open) { mega.hidden = true; mega.classList.remove('closing'); } }, reduce ? 0 : 560);
      if (restore && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    };
    mbtn.addEventListener('click', () => (open ? hide() : show()));
    document.addEventListener('keydown', e => {
      if (!open) return;
      if (e.key === 'Escape') { e.preventDefault(); hide(); }
      if (e.key === 'Tab') {
        const f = focusables(), i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    // links inside the menu: close it (and let in-page anchors scroll)
    mega.addEventListener('click', e => {
      const a = e.target.closest('a[href]'); if (!a) return;
      if (a.target === '_blank') return;
      const samePage = a.pathname.replace(/index\.html$/, '') === here;
      hide(false);
      if (samePage && !a.hash) { e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }
    });

    /* live Dhaka clock */
    const clk = $('[data-mg-clock]', mega);
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit' });
    const tick = () => { if (clk) clk.textContent = fmt.format(new Date()); };
    setInterval(() => open && tick(), 15000);

    /* peek card follows the cursor over page links */
    const peek = $('.mg-peek', mega);
    if (fine && !reduce && peek) {
      let px = 0, py = 0, tx = 0, ty = 0, vx = 0, raf = 0, on = false;
      const loop = () => {
        const nx = px + (tx - px) * 0.18, ny = py + (ty - py) * 0.18; vx = nx - px; px = nx; py = ny;
        peek.style.transform = `translate(${px}px, ${py}px) rotate(${clamp(vx * 0.6, -14, 14)}deg)`;
        raf = on || Math.abs(tx - px) > 0.5 ? requestAnimationFrame(loop) : 0;
      };
      $$('.mg-pg', mega).forEach(a => {
        a.addEventListener('pointerenter', e => {
          if (peek.getAttribute('src') !== a.dataset.peek) peek.src = a.dataset.peek;
          peek.className = 'mg-peek on ' + [...a.classList].find(c => c.startsWith('c-'));
          if (!on) { px = tx = e.clientX + 24; py = ty = e.clientY - 80; }
          on = true; if (!raf) raf = requestAnimationFrame(loop);
        });
        a.addEventListener('pointermove', e => { tx = e.clientX + 24; ty = e.clientY - 80; });
        a.addEventListener('pointerleave', () => { on = false; peek.classList.remove('on'); });
      });
    }

    /* stickers you can fling around */
    const stks = $$('.stk', mega);
    let placed = false;
    function placeStickers() {
      if (placed) return; placed = true;
      const box = $('.mg-stickers', mega), W = mega.clientWidth, H = mega.scrollHeight, st = mega.scrollTop;
      box.style.height = H + 'px';
      // everything readable or clickable is off limits (blocks may still be mid-entrance, so pad vertically)
      const blocks = $$('.mg-t>span,.mg-k,.mg-lbl,.mg-b,.mg-n,.mg-ar,.mg-card,.mg-chip,.mg-post,.mg-clock,.mg-hint,.mg-esc', mega).map(el => {
        const r = el.getBoundingClientRect(); return { l: r.left - 12, t: r.top + st - 40, r: r.right + 12, b: r.bottom + st + 14 };
      });
      const taken = [], step = 18;
      stks.forEach(s => {
        s.style.display = '';
        const w = s.offsetWidth, h = s.offsetHeight, free = [];
        for (let y = 76; y < H - h - 8; y += step) for (let x = 8; x < W - w - 8; x += step) {
          const c = { l: x, t: y, r: x + w, b: y + h };
          const hit = q => c.l < q.r && c.r > q.l && c.t < q.b && c.b > q.t;
          if (!blocks.some(hit) && !taken.some(hit)) free.push(c);
        }
        if (!free.length) { s.style.display = 'none'; return; }
        // prefer spots far from other stickers and inside the first screen, with a little luck
        let best = free[0], bestScore = -Infinity;
        for (let k = 0; k < 40; k++) {
          const c = free[Math.floor(Math.random() * free.length)];
          const d = taken.length ? Math.min(...taken.map(q => Math.hypot(q.l - c.l, q.t - c.t))) : 1e4;
          const score = Math.min(d, 600) + Math.random() * 80 - (c.t > innerHeight ? 200 : 0);
          if (score > bestScore) { bestScore = score; best = c; }
        }
        taken.push({ l: best.l - 16, t: best.t - 16, r: best.r + 16, b: best.b + 16 });
        s._x = best.l; s._y = best.t; s._r = rnd(-12, 12);
        s.style.transform = `translate(${s._x}px, ${s._y}px) rotate(${s._r}deg)`;
      });
    }
    stks.forEach(s => {
      s.addEventListener('pointerdown', e => {
        e.preventDefault(); s.setPointerCapture(e.pointerId); s.classList.add('grab');
        let lx = e.clientX, ly = e.clientY, vx = 0, vy = 0;
        const mv = ev => {
          vx = ev.clientX - lx; vy = ev.clientY - ly; lx = ev.clientX; ly = ev.clientY;
          s._x += vx; s._y += vy; s._r = clamp(s._r + vx * 0.3, -30, 30);
          s.style.transform = `translate(${s._x}px, ${s._y}px) rotate(${s._r}deg) scale(1.08)`;
        };
        const up = () => {
          s.removeEventListener('pointermove', mv); s.removeEventListener('pointerup', up); s.removeEventListener('pointercancel', up);
          s.classList.remove('grab');
          // a little throw with friction, bouncing off the edges
          const fly = () => {
            vx *= 0.92; vy *= 0.92; s._x += vx; s._y += vy;
            const maxX = mega.clientWidth - s.offsetWidth - 4, maxY = mega.scrollHeight - s.offsetHeight - 4;
            if (s._x < 4 || s._x > maxX) { vx *= -0.6; s._x = clamp(s._x, 4, maxX); }
            if (s._y < 4 || s._y > maxY) { vy *= -0.6; s._y = clamp(s._y, 4, maxY); }
            s.style.transform = `translate(${s._x}px, ${s._y}px) rotate(${s._r}deg)`;
            if (Math.abs(vx) + Math.abs(vy) > 0.3) requestAnimationFrame(fly);
          };
          if (!reduce) requestAnimationFrame(fly);
        };
        s.addEventListener('pointermove', mv); s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
      });
    });
    addEventListener('resize', () => { placed = false; if (open) placeStickers(); });
  }
})();

/* footer wordmark: letters hop when you run the cursor across them */
(() => {
  const wm = document.querySelector('.wordmark');
  if (!wm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const text = wm.textContent;
  wm.textContent = '';
  [...text].forEach(ch => {
    const s = document.createElement('span');
    s.className = 'wl'; s.textContent = ch === ' ' ? ' ' : ch;
    s.addEventListener('pointerenter', () => {
      if (s.classList.contains('up')) return;
      s.style.setProperty('--wr', (Math.random() * 16 - 8).toFixed(1) + 'deg');
      s.classList.add('up'); setTimeout(() => s.classList.remove('up'), 450);
    });
    wm.appendChild(s);
  });
})();
