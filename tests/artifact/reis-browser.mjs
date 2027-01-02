// BL-075a (crit. 7): echte browser (Chromium) op de release-HTML en de land-HTML. Reis en Oefenen zien er pixel-voor-pixel hetzelfde uit nu de knoppen
// rechtstreeks op TopoReis staan en de verborgen routekaarten weg zijn. Acht schermen in vier formaten = 32 paren; per scherm controleert het script
// `mode`, `chapterId`, `kind`, de tab en wat het scherm nog meer bepaalt (een verkeerde toestand geeft exit 1).
// Gebruik: node tests/artifact/reis-browser.mjs <release.html> <land.html>   (exit 0/1). Crit. 7(a): release tegen release; 7(b): release tegen land.
// Playwright komt van een bestaande installatie (require('playwright')); geen dependency van het project. Seed en klok als in les-browser.mjs.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {mkdirSync, writeFileSync} from 'node:fs';
import {boot} from '../characterization/support.mjs';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const [firstPath, secondPath] = process.argv.slice(2).map(p => p && resolve(p));
if (!firstPath || !secondPath) { console.error('gebruik: node tests/artifact/reis-browser.mjs <release.html> <land.html>'); process.exit(2); }

const FORMATS = [[1440, 900], [1080, 810], [810, 1080], [390, 844]];
const SEED = 0x70f0, NOW = Date.UTC(2026, 10, 10, 12);
const SEED_JS = `(()=>{let seed=${SEED};Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const D=Date,NOW=${NOW};Date=class extends D{constructor(...a){super(...(a.length?a:[NOW]));}static now(){return NOW;}};})();`;
const PROFILE = JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'});
const sha = buf => createHash('sha256').update(buf).digest('hex');
const problems = [];
const fail = message => { problems.push(message); console.error('FOUT: ' + message); };
const ok = message => console.log('ok   ' + message);

// Beginopslag: city1 met `stage` lessen af, opgebouwd met de echte V2-kern in jsdom; `intro` is de stand van de kennismaking.
async function startStorage(stage, intro = 'done') {
  const a = await boot(null);
  a.ev(`TopoRoute.record(state.route,'city1').stage=${stage};state.route=TopoRoute.restore(state.route,ROUTE_CHAPTERS);persist()`);
  const value = a.storage()['topo-italie-v3'];
  a.close();
  return {'topo-nino-profile-v1': PROFILE, 'topo-nino-intro-v1': intro, 'topo-italie-v3': value};
}
// Het zichtbare element (een echte rechthoek) uit een lijst selectors.
const CLICK = sels => ({arg: sels, fn: sels => {
  const e = sels.flatMap(s => [...document.querySelectorAll(s)]).find(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  if (!e) return false; e.click(); return true;
}});
const WHERE = () => ({mode: state.mode, chapterId: state.route.active?.chapterId ?? null, kind: state.route.active?.kind ?? null, tab: document.body.dataset.v3Tab ?? null,
  selected: TOPO_V3.ui.selected, page: TOPO_V3.ui.page, answer: document.querySelector('#answer')?.value ?? null,
  offer: document.querySelector('dialog.ninoIntroOffer')?.open ?? null});
const PILL = ['.v3Panel .v3Actions button'];
const GO_TAB = tab => ({arg: tab, fn: tab => { TOPO_V3.go(tab); return true; }});
const CONCEPT = () => { const i = document.querySelector('#answer'); i.value = 'Ro'; i.focus(); i.setSelectionRange(0, 1, 'backward'); return true; };

// [beginopslag-stage, kennismaking, naam, verwachte toestand, stappen]. Op de smalle telefoon heeft de hoofdstukpagina geen eigen pagina (gekozen halte).
const WIDE = w => w >= 700;
const SCREENS = [
  [3, 'done', 'Reis overzicht', () => ({mode: 'route', chapterId: null, kind: null, tab: 'reis', selected: 'city2', page: 'overzicht', offer: null}), async () => {}],
  [3, 'done', 'hoofdstukpagina klare halte', w => ({mode: 'route', chapterId: null, kind: null, tab: 'reis', selected: 'city1', page: WIDE(w) ? 'hoofdstuk' : 'overzicht', offer: null}),
    async act => { await act(CLICK(['.v3Row[data-chapter="city1"]']), 'rij city1'); }],
  [3, 'done', 'les na klik op een klare stap', () => ({mode: 'route', chapterId: 'city1', kind: 'discover', tab: 'reis', offer: null}),
    async (act, page) => { await act(CLICK(['.v3Row[data-chapter="city1"]']), 'rij city1'); await page.waitForTimeout(300);
      await act(CLICK(['.v3Panel button.v3StepRow', '.v3Panel .v3Again button']), 'klare stap'); await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000}); }],
  [2, 'done', 'Ga verder met concept', () => ({mode: 'route', chapterId: 'city1', kind: 'write', tab: 'reis', answer: 'Ro', offer: null}),
    async (act, page) => { await act(CLICK(PILL), 'pil Namen schrijven'); await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000});
      await act(CONCEPT, 'concept'); await act(GO_TAB('reis'), 'tab Reis'); await page.waitForTimeout(300); await act(CLICK(PILL), 'Ga verder'); }],
  [0, 'skipped', 'kennismakingsaanbod', () => ({mode: 'route', chapterId: null, kind: null, tab: 'reis', offer: true}), async act => { await act(CLICK(PILL), 'pil'); }],
  [3, 'done', 'Oefenen keuze', () => ({mode: 'route', chapterId: null, kind: null, tab: 'oefenen', offer: null}), async act => { await act(GO_TAB('oefenen'), 'tab Oefenen'); }],
  [3, 'done', 'vrij Aanwijzen gestart', () => ({mode: 'point', chapterId: null, kind: null, tab: 'oefenen', offer: null}), async (act, page) => { await startFree(act, page); }],
  [3, 'done', 'Reis na vrij oefenen', () => ({mode: 'point', chapterId: null, kind: null, tab: 'reis', offer: null}), async (act, page) => { await startFree(act, page); await act(GO_TAB('reis'), 'tab Reis'); }]
];
async function startFree(act, page) {
  await act(GO_TAB('oefenen'), 'tab Oefenen'); await page.waitForTimeout(300);
  await act(CLICK(['.v3FormBtn[data-form="point"]']), 'vorm Aanwijzen'); await act(CLICK(['.v3OefGroep .v3Chip[data-group="city2"]']), 'groep city2');
  await act(CLICK(['.v3Start']), 'Start'); await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000});
}

async function run(file, storages) {
  const out = {};
  const browser = await chromium.launch();
  try {
    for (const [w, h] of FORMATS) {
      const screens = [];
      for (const [stage, intro, name, want, steps] of SCREENS) {
        const ctx = await browser.newContext({viewport: {width: w, height: h}, reducedMotion: 'reduce', deviceScaleFactor: 1});
        await ctx.addInitScript(store => { for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v); }, storages[`${stage}/${intro}`]);
        await ctx.addInitScript({content: SEED_JS});
        const page = await ctx.newPage();
        const errors = [];
        page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
        page.on('pageerror', e => errors.push('pageerror: ' + e.message));
        page.on('dialog', d => d.accept());
        await page.goto(pathToFileURL(file).href);
        await page.waitForSelector('html.v3Ready', {state: 'attached', timeout: 60000});
        await page.waitForTimeout(500);
        const act = async (f, what) => { const [fn, arg] = typeof f === 'function' ? [f, undefined] : [f.fn, f.arg]; if (!(await page.evaluate(fn, arg))) throw Error(`${w}x${h}: ${name}: ${what} niet gevonden`); };
        try { await steps(act, page, w); } catch (e) { throw Error(`${w}x${h}: scherm "${name}": ${e.message.split('\n')[0]}; toestand ${JSON.stringify(await page.evaluate(WHERE))}`); }
        await page.waitForTimeout(700);
        const where = await page.evaluate(WHERE), expected = want(w);
        for (const [k, v] of Object.entries(expected)) if (where[k] !== v) throw Error(`${w}x${h}: scherm "${name}": ${k} is ${where[k]}, verwacht ${v}`);
        screens.push({name, errors: errors.splice(0), where, shot: await page.screenshot()});
        await ctx.close();
      }
      out[`${w}x${h}`] = screens;
    }
  } finally { await browser.close(); }
  return out;
}

const storages = {};
for (const [stage, intro] of SCREENS.map(s => [s[0], s[1]])) storages[`${stage}/${intro}`] ??= await startStorage(stage, intro);
try {
  const first = await run(firstPath, storages), second = await run(secondPath, storages);
  let pairs = 0;
  for (const key of Object.keys(first)) {
    if (first[key].length !== 8 || second[key].length !== 8) fail(`${key}: verwacht 8 schermen, eerste ${first[key].length}, tweede ${second[key].length}`);
    for (const [n, r] of first[key].entries()) {
      const l = second[key][n], tag = `${key} scherm ${n + 1} (${r.name})`;
      for (const [name, x] of [['eerste', r], ['tweede', l]]) {
        if (x.errors.length) fail(`${tag} ${name}: ${x.errors.length} fouten, bv. ${x.errors[0]}`); else ok(`${tag} ${name}: 0 console-errors en 0 pageerrors`);
      }
      if (JSON.stringify(r.where) !== JSON.stringify(l.where)) fail(`${tag}: toestand verschilt: ${JSON.stringify(r.where)} tegen ${JSON.stringify(l.where)}`);
      // Met REIS_SHOTS=<map> komen de beelden van het tweede bestand als png in die map (om ze te bekijken).
      if (process.env.REIS_SHOTS) { mkdirSync(process.env.REIS_SHOTS, {recursive: true}); writeFileSync(`${process.env.REIS_SHOTS}/${key}-${n + 1}.png`, l.shot); }
      if (!r.shot.equals(l.shot)) fail(`${tag}: screenshots verschillen (${r.shot.length} tegen ${l.shot.length} bytes)`);
      else { pairs++; ok(`${tag}: screenshots byte-gelijk (${l.shot.length} bytes, sha256 ${sha(l.shot).slice(0, 16)})`); }
    }
  }
  console.log(`${pairs} gelijke paren (verwacht 32)`);
  if (pairs !== 32) fail(`aantal gelijke paren ${pairs}, verwacht 32`);
} catch (e) { fail('uitzondering: ' + e.stack); }
console.log(problems.length ? `${problems.length} probleem/problemen` : 'alles groen');
process.exit(problems.length ? 1 : 0);
