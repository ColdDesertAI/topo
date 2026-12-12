// BL-069: real UI swap proof. node ... <base.html> <preview.html> <art.json> <outdir>
// Selectors: reis.js:68 (nav), :452–469 (rows), :521–525 (header); boek.js (book is reached via rewards).
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {landSlots, sha} from '../../src/build/art.mjs';
const SELECTORS = {ready: 'html.v3Ready', nav: '.v3Side button[data-nav="rewards"]', chapter: '.v3Row[data-chapter]', header: '.v3CardScene img'};
const SEED = 0x70f0, NOW = Date.UTC(2026, 10, 10, 12);
const require = createRequire(import.meta.url), {chromium} = require('playwright');
const [it, demo, config, dir] = process.argv.slice(2);
if (!dir) throw Error('gebruik: art-swap.mjs <it.html> <demo.html> <art.json> <uitmap>');
mkdirSync(dir, {recursive: true});
const pack = JSON.parse(readFileSync(config)), baseline = new Map(landSlots(readFileSync(it, 'utf8')).land.map(s => [s.key, s.value]));
const chosen = Object.keys(pack.slots).find(k => k.startsWith('scenes.') && k.endsWith('.kop'));
assert.ok(chosen, 'een geruilde kopscène is vereist');
const chapter = chosen.split('.')[1], shots = {};
const browser = await chromium.launch();
try {
  for (const [label, file] of [['it', it], ['fr', demo]]) {
    const ctx = await browser.newContext({viewport: {width: 1080, height: 810}, deviceScaleFactor: 1, reducedMotion: 'reduce'});
    await ctx.addInitScript(({SEED, NOW}) => {
      let seed = SEED; Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      const D = Date; Date = class extends D { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
      localStorage.setItem('topo-nino-profile-v1', JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'}));
      localStorage.setItem('topo-nino-intro-v1', 'done');
    }, {SEED, NOW});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(resolve(file)).href);
    await page.waitForSelector(SELECTORS.ready, {state: 'attached', timeout: 60000});
    await page.evaluate(() => document.fonts.ready);
    if (label === 'fr') {
      const slots = await page.evaluate(keys => Object.fromEntries(keys.map(key => {
        const parts = key.split('.'); let v = parts.shift() === 'scenes' ? window.TOPO_V3_SCENES : window.TOPO_V3_ART;
        if (['landmarks', 'lifestyle'].includes(parts[0])) { const group = parts.shift(), id = parts.shift(), size = parts.shift(); v = v[group].items.find(e => e.id === id).exports[size].src; }
        else for (const part of parts) v = v[part];
        return [key, v];
      })), [...baseline.keys()]);
      for (const [key, original] of baseline) {
        if (pack.slots[key]) assert.equal(sha(Buffer.from(slots[key].split(',')[1], 'base64')), pack.slots[key].sha256, key);
        else assert.equal(slots[key], original, key + ' fallback');
      }
      console.log(`PASS ${baseline.size} slothashes/fallbacks in browser`);
      assert.match(await page.locator('aside').last().textContent(), /fallback/);
    }
    for (const n of [1, 2, 3]) {
      if (n === 2) await page.locator(SELECTORS.chapter + `[data-chapter="${chapter}"]:visible`).first().click();
      if (n === 3) await page.locator(SELECTORS.nav + ':visible').first().click();
      await page.waitForTimeout(600);
      if (n === 2) { await page.locator(SELECTORS.header + ':visible').first().waitFor(); assert.ok(await page.locator(SELECTORS.header + ':visible').first().evaluate(e => e.complete && e.naturalWidth > 0)); }
      assert.deepEqual(errors.splice(0), [], `${label} S${n} browsererrors`);
      const bytes = await page.screenshot({type: 'jpeg', quality: 80});
      assert.ok(bytes.length <= 250 * 1024, `S${n} ${label} <=250KB`);
      const path = resolve(dir, `BL-069-ruilproef-s${n}-${label}.jpg`); writeFileSync(path, bytes); shots[`${label}${n}`] = bytes;
      console.log(`PASS ${label} S${n}: 0 errors; ${bytes.length} bytes; ${path}`);
    }
    await ctx.close();
  }
  for (const n of [1, 2]) { assert.ok(!shots['it' + n].equals(shots['fr' + n]), `S${n}: IT != FR`); console.log(`PASS S${n} IT != FR`); }
} finally { await browser.close(); }
