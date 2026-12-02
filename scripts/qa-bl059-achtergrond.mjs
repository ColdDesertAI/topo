// BL-059: the V3 landscape must fill the whole window on the web build, also on a screen whose content is shorter than
// the window (the finish screen on a tall desktop window, kids test 1-12). Cause: split-site.mjs gave <html> its own
// lavender background for the loader; a background on <html> stops the body background from spreading to the canvas, so
// the landscape stopped at the end of <body>. Run after `npm run build && SITE_ITALIE=v3 npm run build:site`.
// Usage: node scripts/qa-bl059-achtergrond.mjs [page under dist/italie, default index.html]. Exit 1 when <html> keeps its own
// background after loading (then the landscape ends at the bottom of <body>).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(new URL('..', import.meta.url).pathname, 'dist');
const page = process.argv[2] || 'index.html';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try { const body = await readFile(join(root, path.endsWith('/') ? path + 'index.html' : path)); res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch();
let failed = 0;
try {
  for (const [w, h] of [[1600, 1000], [2240, 1260], [1080, 810]]) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.goto(`http://localhost:${port}/italie/${page}`);
    await p.waitForFunction(() => document.documentElement.classList.contains('v3Shown') && window.TopoBook, null, { timeout: 15000 });
    await p.getByRole('button', { name: 'Start meteen' }).click({ timeout: 3000 }).catch(() => {});
    await p.getByRole('button', { name: 'Naar mijn reis' }).click({ timeout: 3000 }).catch(() => {});
    // A screen whose content ends well above the bottom of the window (as the finish screen did on the iMac).
    await p.addStyleTag({ content: '.layout{height:' + Math.round(h * 0.75) + 'px!important;min-height:0!important;overflow:hidden!important}' });
    await p.evaluate(() => window.TopoBook.open(document.body));
    await p.waitForTimeout(600);
    // Root cause check: once the app is shown, <html> has no background of its own, so the body background (the landscape)
    // is painted on the whole canvas. Then measure that nothing on <html> covers the strip below the shortened content.
    const r = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement), b = document.body.getBoundingClientRect();
      return { bg: cs.backgroundColor, img: cs.backgroundImage, bodyBottom: Math.round(b.bottom), land: getComputedStyle(document.body).backgroundImage !== 'none' }; });
    const ok = r.land && r.img === 'none' && /rgba\(0, 0, 0, 0\)|transparent/.test(r.bg);
    console.log(`${ok ? 'PASS' : 'FAIL'} ${w}x${h}: body eindigt op ${r.bodyBottom}px, html-achtergrond ${r.bg} (moet transparant zijn)`);
    if (!ok) failed++;
    await p.close();
  }
} finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
