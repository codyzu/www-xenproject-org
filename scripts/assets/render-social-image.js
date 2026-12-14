// Renders public/img/social-card.png, the 1200x630 image that link previews
// (Open Graph, X, LinkedIn, Slack) use when a page sets no image of its own.
// Those services do not display SVG, so the site's SVG logo cannot be used.
// The card is drawn from the site's own logo, design tokens and Inter font.
//
// Run `npm run render:social-image` after changing the logo, the brand
// colors or the text below, and commit the resulting PNG.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const output = path.join(root, 'public/img/social-card.png');
const logo = fs.readFileSync(path.join(root, 'public/img/logo-xen-reverse.svg'), 'utf8');
const font = fs.readFileSync(path.join(root, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64');

// Values from src/styles/foundation/tokens.css.
const tokens = {
  surface0: '#05080e',
  surface1: '#0b1320',
  surface2: '#142238',
  textPrimary: '#f7fbff',
  textSecondary: '#c8d4e5',
  accent: '#85c241',
  accentSecondary: '#4fb3ff',
};

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
@font-face { font-family: Inter; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; }
body {
  font-family: Inter, sans-serif;
  color: ${tokens.textPrimary};
  background:
    radial-gradient(circle at 88% 18%, rgb(133 194 65 / 0.22), transparent 42%),
    radial-gradient(circle at 78% 92%, rgb(79 179 255 / 0.16), transparent 45%),
    linear-gradient(135deg, ${tokens.surface1}, ${tokens.surface0});
  padding: 72px 80px;
  display: flex; flex-direction: column; justify-content: space-between;
  position: relative; overflow: hidden;
}
body::before {
  content: ''; position: absolute; inset: 0;
  background-image:
    linear-gradient(rgb(198 214 235 / 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgb(198 214 235 / 0.06) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: linear-gradient(90deg, transparent 35%, black);
}
.logo svg { width: 260px; height: auto; display: block; }
.eyebrow { color: ${tokens.accent}; font-size: 26px; font-weight: 600; letter-spacing: 0.02em; margin-bottom: 20px; }
h1 { font-size: 60px; line-height: 1.1; font-weight: 700; letter-spacing: -0.02em; max-width: 960px; }
.footer { display: flex; justify-content: space-between; align-items: baseline; color: ${tokens.textSecondary}; font-size: 26px; }
.footer strong { color: ${tokens.textPrimary}; font-weight: 600; }
.bar { position: absolute; left: 0; top: 0; bottom: 0; width: 10px; background: ${tokens.accent}; }
</style></head><body>
<div class="bar"></div>
<div class="logo">${logo}</div>
<div>
  <p class="eyebrow">A Linux Foundation Project</p>
  <h1>Open source type-1 hypervisor for cloud, servers, embedded and automotive systems</h1>
</div>
<div class="footer"><span>Isolation, security and long-term control</span><strong>xenproject.org</strong></div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 630}, deviceScaleFactor: 1});
await page.setContent(html);
await page.evaluate(async () => document.fonts.ready);
const screenshot = await page.screenshot({type: 'png'});
await browser.close();
// A palette PNG keeps the card small enough for link-preview services.
await sharp(screenshot).png({palette: true, quality: 90, compressionLevel: 9, effort: 10}).toFile(output);
console.log(`Wrote ${path.relative(root, output)}`);
