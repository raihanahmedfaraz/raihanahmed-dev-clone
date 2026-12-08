// Renders the RA monogram images used across the site (no photos, no faces).
// Usage: node tools/redesign/mark_images.js   (needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'wp-content/uploads/2026/12');
const d = fs.readFileSync(path.join(__dirname, 'ra-mark-path.txt'), 'utf8').trim();

// the mark, filled with a soft gradient so the halftone dots vary in size
const mark = (fill, size, grad = null) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 377.2 377.2" width="${size}" height="${size}">
  ${grad ? `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${grad[0]}"/><stop offset="1" stop-color="${grad[1]}"/></linearGradient></defs>` : ''}
  <path fill="${grad ? 'url(#g)' : fill}" fill-rule="evenodd" d="${d}"/></svg>`;

const card = (bg, dots, ink, sub, fill) => `<body style="margin:0;width:1200px;height:630px;overflow:hidden;background:${bg};position:relative;
  background-image:radial-gradient(${dots} 2px,transparent 2.6px);background-size:28px 28px;font-family:'JetBrains Mono',ui-monospace,monospace">
  <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-56%)">${mark(fill, 340)}</div>
  <div style="position:absolute;left:0;right:0;bottom:46px;text-align:center;font-size:24px;letter-spacing:.08em;color:${ink}">${sub}</div></body>`;

const jobs = [
  // stipple source for the homepage hero and About card: transparent, gradient mark
  { file: 'ra-monogram.png', w: 1200, h: 1290, transparent: true,
    html: `<body style="margin:0;background:transparent"><div style="padding:170px 170px 260px">${mark('', 860, ['#141C3A', '#B79BFF'])}</div></body>` },
  // About card: tall tile, the mark sits on a dotted lavender ground
  { file: 'ra-card.png', w: 900, h: 1060, html: `<body style="margin:0;width:900px;height:1060px;overflow:hidden;background:#E7EDF7;position:relative;
    background-image:radial-gradient(#6E07F322 2.4px,transparent 3px);background-size:34px 34px">
    <div style="position:absolute;left:50%;top:47%;transform:translate(-50%,-50%)">${mark('', 600, ['#141C3A', '#6E07F3'])}</div></body>` },
  { file: 'ra-card-purple.png', w: 900, h: 900, html: `<body style="margin:0;width:900px;height:900px;overflow:hidden;background:#6E07F3;position:relative;
    background-image:radial-gradient(#ffffff26 2.4px,transparent 3px);background-size:34px 34px">
    <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)">${mark('', 520, ['#5BE9B9', '#E7EDF7'])}</div></body>` },
  { file: 'ra-og.png', w: 1200, h: 630, html: card('#E7EDF7', '#6E07F322', '#141C3A', 'RAIHAN AHMED · WEB · GROWTH · AUTOMATION', '#6E07F3') },
  { file: 'ra-cover-purple.png', w: 1200, h: 630, html: card('#6E07F3', '#ffffff22', '#ffffff', 'RAIHAN AHMED', '#5BE9B9') },
  { file: 'ra-cover-mint.png', w: 1200, h: 630, html: card('#5BE9B9', '#141C3A1f', '#141C3A', 'RAIHAN AHMED', '#141C3A') },
  { file: 'ra-cover-ink.png', w: 1200, h: 630, html: card('#141C3A', '#ffffff1a', '#ffffff', 'RAIHAN AHMED', '#6E07F3') }
];

(async () => {
  const b = await chromium.launch();
  for (const j of jobs) {
    const p = await b.newPage({ viewport: { width: j.w, height: j.h } });
    await p.setContent(j.html);
    await p.screenshot({ path: path.join(OUT, j.file), omitBackground: !!j.transparent });
    await p.close();
    console.log('wrote', j.file);
  }
  await b.close();
})();
