// BL-064: echte browser (Chromium; WebKit als beschikbaar) op de release-HTML en de land-HTML.
// Gebruik: node tests/artifact/browser-smoke.mjs <release.html> <land.html>   (exit 0/1)
// Playwright komt van een bestaande installatie (require('playwright') / NODE_PATH); geen dependency van het project.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {webkitAvailable, webkit} from '../../scripts/qa-webkit.mjs';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const [releasePath, landPath] = process.argv.slice(2).map(p => p && resolve(p));
if (!releasePath || !landPath) { console.error('gebruik: node tests/artifact/browser-smoke.mjs <release.html> <land.html>'); process.exit(2); }

const FORMATS = [[1080, 810], [810, 1080]];
const PROFILE = JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'});
const STORE = {'topo-nino-profile-v1': PROFILE, 'topo-nino-intro-v1': 'done'};
const problems = [];
const fail = message => { problems.push(message); console.error('FOUT: ' + message); };
const ok = message => console.log('ok   ' + message);

async function chromiumRun(label, file) {
  const out = {};
  const browser = await chromium.launch();
  try {
    for (const [w, h] of FORMATS) {
      const ctx = await browser.newContext({viewport: {width: w, height: h}, reducedMotion: 'reduce', deviceScaleFactor: 1});
      await ctx.addInitScript(store => { for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v); }, STORE);
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      await page.goto(pathToFileURL(file).href);
      await page.waitForSelector('html.v3Ready', {state: 'attached', timeout: 60000});
      await page.waitForTimeout(500);
      const core = await page.evaluate(() => typeof TopoCore);
      out[`${w}x${h}`] = {errors, core, shot: await page.screenshot()};
      await ctx.close();
    }
  } finally { await browser.close(); }
  return out;
}

async function webkitRun(label, file) {
  const out = {};
  const url = pathToFileURL(file).href;
  for (const [w, h] of FORMATS) {
    const b = await webkit();
    try {
      await b.viewport(w, h);
      await b.goto(url);
      await b.eval('for(const [k,v] of Object.entries(arguments[0]))localStorage.setItem(k,v)', STORE);
      await b.css('*{animation:none!important;transition:none!important}');
      await b.goto(url);
      for (let n = 0; n < 120 && !(await b.eval('return document.documentElement.classList.contains("v3Ready")')); n++) await b.wait(500);
      if (!(await b.eval('return document.documentElement.classList.contains("v3Ready")'))) throw Error('v3Ready bleef uit (WebKit)');
      await b.wait(500);
      // WebKit geeft hier geen console-/pageerror-stroom; fouten tijdens het laden zouden v3Ready blokkeren.
      out[`${w}x${h}`] = {errors: [], core: await b.eval('return typeof TopoCore'), shot: await b.shot()};
    } finally { await b.close(); }
  }
  return out;
}

async function compare(engine, run) {
  const rel = await run('release', releasePath), land = await run('land', landPath);
  for (const key of Object.keys(rel)) {
    const tag = `${engine} ${key}`;
    for (const [name, r] of [['release', rel[key]], ['land', land[key]]]) {
      if (r.errors.length) fail(`${tag} ${name}: ${r.errors.length} fouten, bv. ${r.errors[0]}`); else ok(`${tag} ${name}: 0 console-errors en 0 pageerrors`);
    }
    if (rel[key].core !== 'undefined') fail(`${tag} release: typeof TopoCore is ${rel[key].core}, verwacht undefined`); else ok(`${tag} release: typeof TopoCore undefined`);
    if (land[key].core !== 'object') fail(`${tag} land: typeof TopoCore is ${land[key].core}, verwacht object`); else ok(`${tag} land: typeof TopoCore object`);
    if (!rel[key].shot.equals(land[key].shot)) fail(`${tag}: screenshots verschillen (${rel[key].shot.length} tegen ${land[key].shot.length} bytes)`); else ok(`${tag}: screenshots byte-gelijk (${land[key].shot.length} bytes)`);
  }
}

try {
  await compare('chromium', chromiumRun);
  if (webkitAvailable()) await compare('webkit', webkitRun); else console.log('WebKit niet beschikbaar (WebKitWebDriver/Xvfb/MiniBrowser ontbreken): alleen Chromium gedraaid');
} catch (e) { fail('uitzondering: ' + e.message); }
console.log(problems.length ? `${problems.length} probleem/problemen` : 'alles groen');
process.exit(problems.length ? 1 : 0);
