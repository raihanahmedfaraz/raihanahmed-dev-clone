/* raihanahmed.dev — About, Mentorship and form pages */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  /* portrait cards tilt toward the cursor */
  if (fine && !reduce) $$('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg'); el.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  });

  /* label cloud: pills drift apart from the cursor */
  const cloud = $('[data-cloud]');
  if (cloud && fine && !reduce) {
    const pills = $$('.lbl', cloud);
    cloud.addEventListener('pointermove', e => {
      pills.forEach(p => {
        const r = p.getBoundingClientRect(), dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY;
        const d = Math.hypot(dx, dy), f = Math.max(0, 1 - d / 160) * 26;
        p.style.translate = d ? `${(dx / d * f).toFixed(1)}px ${(dy / d * f).toFixed(1)}px` : '';
      });
    });
    cloud.addEventListener('pointerleave', () => pills.forEach(p => { p.style.translate = ''; }));
  }

  /* accordion: one open at a time */
  const acc = $$('.acc-item');
  acc.forEach(d => d.addEventListener('toggle', () => { if (d.open) acc.forEach(o => { if (o !== d) o.open = false; }); }));

  /* forms: send in place, show a thank-you card */
  $$('form[data-rform]').forEach(form => {
    const card = form.closest('.fcard'), done = $('.fdone', card), msg = $('.fmsg', form);
    const errText = ($('template[data-err]', card) || {}).innerHTML || 'Something went wrong.';
    const btn = $('button[type=submit]', form);
    const showDone = () => { form.hidden = true; done.hidden = false; done.classList.add('pop'); };
    if (/[?&]sent=1/.test(location.search)) showDone();
    form.addEventListener('submit', async e => {
      e.preventDefault();
      msg.textContent = '';
      $$('.ff.bad', form).forEach(f => f.classList.toggle('bad', false));
      let firstBad = null;
      $$('input[required], textarea[required]', form).forEach(inp => {
        const ok = inp.type === 'radio' ? !!form.querySelector(`input[name="${inp.name}"]:checked`) : inp.checkValidity() && inp.value.trim() !== '';
        if (!ok) { const ff = inp.closest('.ff'); ff.classList.toggle('bad', true); firstBad = firstBad || ff; }
      });
      if (firstBad) { msg.textContent = 'Please fill in the highlighted fields.'; firstBad.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); return; }
      btn.disabled = true; btn.classList.toggle('busy', true);
      try {
        const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok) showDone(); else msg.textContent = j.message || errText;
      } catch { msg.textContent = errText; }
      btn.disabled = false; btn.classList.toggle('busy', false);
    });
  });
})();
