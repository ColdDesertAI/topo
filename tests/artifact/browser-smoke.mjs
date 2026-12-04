// BL-064: echte browser (Chromium; WebKit als beschikbaar) op de release-HTML en de land-HTML.
// Gebruik: node tests/artifact/browser-smoke.mjs <release.html> <land.html>   (exit 0/1)
// Playwright komt van een bestaande installatie (require('playwright') / NODE_PATH); geen dependency van het project.
// BL-066: vaste seed (Math.random = dezelfde LCG als seeded() in tests/characterization/support.mjs, seed 0x70f0; Date vast op NOW)
// en twee schermen per formaat en engine: scherm 1 = de startpagina, scherm 2 = de eerste oefenvraag met kaart, via de echte UI.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {webkitAvailable, webkit} from '../../scripts/qa-webkit.mjs';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const [releasePath, landPath] = process.argv.slice(2).map(p => p && resolve(p));
if (!releasePath || !landPath) { console.error('gebruik: node tests/artifact/browser-smoke.mjs <release.html> <land.html>'); process.exit(2); }

const FORMATS = [[1080, 810], [810, 1080]];
const SEED = 0x70f0, NOW = Date.UTC(2026, 10, 10, 12);
// Klikroute naar de eerste oefenvraag (scripts/v3/shell.js: nav 'Oefenen'; scripts/v3/les.js: v3FormBtn, v3Start). Eerste zichtbare element met deze css en tekst.
const ROUTE = [
  {css: 'button.v3NavItem', text: 'Oefenen'},
  {css: 'button.v3FormBtn', text: 'Aanwijzen'},
  {css: 'button.v3Start', text: ''}
];
// Een bron voor beide engines: in Chromium als init-script (vóór de pagina), in WebKit via eval direct na het laden en vóór de eerste klik.
const SEED_JS = `(()=>{let seed=${SEED};Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const D=Date,NOW=${NOW};Date=class extends D{constructor(...a){super(...(a.length?a:[NOW]));}static now(){return NOW;}};})();`;
const CLICK_JS = `const [css,text]=arguments;const e=[...document.querySelectorAll(css)].find(e=>e.offsetParent&&e.textContent.trim().startsWith(text));if(e)e.click();return !!e;`;
const PROMPT_JS = 'return document.querySelector("#prompt")?.textContent?.trim()||""';
const PROFILE = JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'});
const STORE = {'topo-nino-profile-v1': PROFILE, 'topo-nino-intro-v1': 'done'};
const problems = [];
const fail = message => { problems.push(message); console.error('FOUT: ' + message); };
const ok = message => console.log('ok   ' + message);
const sha = buf => createHash('sha256').update(buf).digest('hex');

async function chromiumRun(label, file) {
  const out = {};
  const browser = await chromium.launch();
  try {
    for (const [w, h] of FORMATS) {
      const ctx = await browser.newContext({viewport: {width: w, height: h}, reducedMotion: 'reduce', deviceScaleFactor: 1});
      await ctx.addInitScript(store => { for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v); }, STORE);
      await ctx.addInitScript({content: SEED_JS});
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      await page.goto(pathToFileURL(file).href);
      await page.waitForSelector('html.v3Ready', {state: 'attached', timeout: 60000});
      await page.waitForTimeout(500);
      const screens = [];
      const core = await page.evaluate(() => typeof TopoCore);
      screens.push({errors: errors.splice(0), core, prompt: '', shot: await page.screenshot()});
      for (const {css, text} of ROUTE) {
        const hit = await page.evaluate(([c, t]) => { const e = [...document.querySelectorAll(c)].find(e => e.offsetParent && e.textContent.trim().startsWith(t)); if (e) e.click(); return !!e; }, [css, text]);
        if (!hit) throw Error(`klikroute: ${css} "${text}" niet gevonden`);
        await page.waitForTimeout(400);
      }
      await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000});
      await page.waitForTimeout(500);
      const prompt = await page.evaluate(() => document.querySelector('#prompt').textContent.trim());
      screens.push({errors: errors.splice(0), core, prompt, shot: await page.screenshot()});
      out[`${w}x${h}`] = screens;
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
      await b.eval(SEED_JS);
      await b.wait(500);
      // WebKit geeft hier geen console-/pageerror-stroom; fouten tijdens het laden zouden v3Ready blokkeren.
      const core = await b.eval('return typeof TopoCore');
      const screens = [{errors: [], core, prompt: '', shot: await b.shot()}];
      for (const {css, text} of ROUTE) {
        if (!(await b.eval(CLICK_JS, css, text))) throw Error(`klikroute: ${css} "${text}" niet gevonden`);
        await b.wait(400);
      }
      for (let n = 0; n < 60 && !(await b.eval(PROMPT_JS)); n++) await b.wait(500);
      await b.wait(500);
      screens.push({errors: [], core, prompt: await b.eval(PROMPT_JS), shot: await b.shot()});
      out[`${w}x${h}`] = screens;
    } finally { await b.close(); }
  }
  return out;
}

async function compare(engine, run) {
  const rel = await run('release', releasePath), land = await run('land', landPath);
  for (const key of Object.keys(rel)) {
    for (const n of [0, 1]) {
      const tag = `${engine} ${key} scherm ${n + 1}`, r = rel[key][n], l = land[key][n];
      for (const [name, x] of [['release', r], ['land', l]]) {
        if (x.errors.length) fail(`${tag} ${name}: ${x.errors.length} fouten, bv. ${x.errors[0]}`); else ok(`${tag} ${name}: 0 console-errors en 0 pageerrors`);
      }
      if (r.core !== 'undefined') fail(`${tag} release: typeof TopoCore is ${r.core}, verwacht undefined`); else ok(`${tag} release: typeof TopoCore undefined`);
      if (l.core !== 'object') fail(`${tag} land: typeof TopoCore is ${l.core}, verwacht object`); else ok(`${tag} land: typeof TopoCore object`);
      if (n === 1) {
        if (!r.prompt || r.prompt !== l.prompt) fail(`${tag}: #prompt verschilt of is leeg (release ${JSON.stringify(r.prompt)}, land ${JSON.stringify(l.prompt)})`); else ok(`${tag}: #prompt gelijk (${JSON.stringify(l.prompt)})`);
      }
      if (!r.shot.equals(l.shot)) fail(`${tag}: screenshots verschillen (${r.shot.length} tegen ${l.shot.length} bytes)`); else ok(`${tag}: screenshots byte-gelijk (${l.shot.length} bytes, sha256 ${sha(l.shot).slice(0, 16)})`);
    }
  }
}

try {
  await compare('chromium', chromiumRun);
  if (webkitAvailable()) await compare('webkit', webkitRun); else console.log('WebKit niet beschikbaar (WebKitWebDriver/Xvfb/MiniBrowser ontbreken): alleen Chromium gedraaid');
} catch (e) { fail('uitzondering: ' + e.message); }
console.log(problems.length ? `${problems.length} probleem/problemen` : 'alles groen');
process.exit(problems.length ? 1 : 0);
