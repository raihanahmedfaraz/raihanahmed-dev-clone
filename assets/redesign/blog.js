/* raihanahmed.dev — blog extras: reading bar, live table of contents, copy link, category filter */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* reading progress */
  const bar = $('.readbar'), prose = $('.prose');
  if (bar && prose) {
    let tick = false;
    const upd = () => {
      tick = false;
      const r = prose.getBoundingClientRect(), total = r.height - innerHeight * 0.6;
      bar.style.setProperty('--read', Math.min(1, Math.max(0, -r.top / Math.max(1, total))).toFixed(4));
    };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
    addEventListener('resize', upd); upd();
  }

  /* table of contents follows the reader */
  const links = $$('.ptoc ol a');
  if (links.length) {
    const heads = links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
    let cur = null;
    const set = a => {
      if (a === cur) return;
      if (cur) cur.classList.toggle('on', false);
      cur = a;
      if (a) a.classList.toggle('on', true);
    };
    const pick = () => {
      let idx = -1;
      heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.3) idx = i; });
      set(idx >= 0 ? links[idx] : null);
    };
    addEventListener('scroll', () => requestAnimationFrame(pick), { passive: true }); pick();
    links.forEach(a => a.addEventListener('click', e => {
      const h = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!h) return;
      e.preventDefault();
      h.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', a.hash);
    }));
  }

  /* on small screens the table of contents starts folded */
  const tocBox = $('details.ptoc-box');
  if (tocBox && matchMedia('(max-width: 1000px)').matches) tocBox.open = false;

  /* copy link */
  $$('.sbtn.copy').forEach(b => b.addEventListener('click', async () => {
    const t = b.querySelector('span'), url = b.dataset.url || location.href;
    try { await navigator.clipboard.writeText(url); t.textContent = 'Copied!'; b.classList.toggle('done', true); }
    catch { t.textContent = url; }
    setTimeout(() => { t.textContent = 'Copy link'; b.classList.toggle('done', false); }, 1800);
  }));

  /* on /articles/, category pills filter in place (they stay real links for no-JS and other pages) */
  const cats = $('.cats'), all = $('.cats a[data-cat="all"].on');
  if (cats && all) {
    const items = $$('.blist .feature, .blist .pcard');
    const count = $('.count');
    const base = count ? count.textContent : '';
    $$('a', cats).forEach(a => a.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const c = a.dataset.cat;
      $$('a', cats).forEach(x => { x.classList.toggle('on', x === a); x.toggleAttribute('aria-current', x === a); });
      let n = 0;
      items.forEach(it => {
        const show = c === 'all' || it.dataset.cats.split(' ').includes(c);
        it.hidden = !show;
        if (show) {
          n++;
          if (!reduce) { it.classList.toggle('in', false); void it.offsetWidth; requestAnimationFrame(() => it.classList.toggle('in', true)); }
        }
      });
      if (count) count.textContent = c === 'all' ? base : `${n} article${n === 1 ? '' : 's'} · ${a.firstChild.textContent.trim()}`;
    }));
  }
})();
