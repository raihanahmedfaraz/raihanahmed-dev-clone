// Renders share/cover images from the illustrated portrait (no photos).
// Usage: node tools/redesign/vector_covers.js   (needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DIR = path.join(ROOT, 'wp-content/uploads/2026/12');
const svg = fs.readFileSync(path.join(DIR, 'raihan-vector.svg'), 'utf8')
  .replace(/\swidth="\d+" height="\d+"/, ' preserveAspectRatio="xMidYMax meet"');

const PAL = {
  natural: '',
  purple: '--skin:#C2A2FB;--skin-hi:#E7DDFE;--skin-sh:#9455F6;--shirt:#fff;--shirt-sh:#E7DDFE;--suit:#141C3A;--suit-hi:#2B2F63;--hair:#141C3A;--feat:#1B0F45',
  mint: '--skin:#8FF0CF;--skin-hi:#D9FBEF;--skin-sh:#2FC493;--shirt:#fff;--shirt-sh:#D9FBEF;--suit:#141C3A;--suit-hi:#0F6B52;--hair:#141C3A;--feat:#0D3B2E'
};
const SHADES = `<svg viewBox="0 0 1014 1163" preserveAspectRatio="xMidYMax meet" style="position:absolute;inset:0;width:100%;height:100%">
  <g fill="#141C3A" stroke="#141C3A" stroke-width="8"><rect x="382" y="392" width="146" height="84" rx="34"/><rect x="550" y="392" width="146" height="84" rx="34"/></g>
  <path d="M528 418 Q539 404 550 418 M384 420 L350 410 M694 420 L716 412" fill="none" stroke="#141C3A" stroke-width="10" stroke-linecap="round"/>
  <path d="M402 410 l36 0 M570 410 l36 0" stroke="GLARE" stroke-width="8" stroke-linecap="round"/></svg>`;

const covers = [
  { file: 'raihan-vector-og.png', w: 1200, h: 630, bg: '#E7EDF7', pal: 'natural', dots: '#6E07F3' },
  { file: 'raihan-vector-cover-lav.png', w: 1200, h: 630, bg: '#E7EDF7', pal: 'natural', dots: '#6E07F3' },
  { file: 'raihan-vector-cover-purple.png', w: 1200, h: 630, bg: '#6E07F3', pal: 'mint', dots: '#5BE9B9', shades: '#C2A2FB' },
  { file: 'raihan-vector-cover-mint.png', w: 1200, h: 630, bg: '#5BE9B9', pal: 'purple', dots: '#141C3A', shades: '#5BE9B9' }
];

(async () => {
  const b = await chromium.launch();
  for (const c of covers) {
    const p = await b.newPage({ viewport: { width: c.w, height: c.h } });
    await p.setContent(`<body style="margin:0;width:${c.w}px;height:${c.h}px;overflow:hidden;background:${c.bg};
      background-image:radial-gradient(${c.dots}33 2px,transparent 2.5px);background-size:26px 26px">
      <div style="position:absolute;left:50%;bottom:0;height:92%;aspect-ratio:1014/1163;transform:translateX(-50%)">
      ${svg}${c.shades ? SHADES.replace('GLARE', c.shades) : ''}</div>
      <style>svg.vp{position:absolute;inset:0;width:100%;height:100%;${PAL[c.pal]}}</style></body>`);
    await p.screenshot({ path: path.join(DIR, c.file) });
    await p.close();
    console.log('wrote', c.file);
  }
  await b.close();
})();
