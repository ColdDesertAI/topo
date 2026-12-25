// BL-073a (crit. 8 en 9): echte browser (Chromium) op de release-HTML en de land-HTML. De les ziet er pixel-voor-pixel hetzelfde uit
// en het verborgen V2-dock (#routeMapDock) is in de release nergens zichtbaar en in het artefact niet in de DOM.
// BL-073b (crit. 8 en 9): vijf schermen erbij (toetsvraag, vrij aanwijzen, resultaat Ontdekken, resultaat Namen schrijven met stempel, resultaat goud
// verdiend; 11 schermen, 44 paren), en de verborgen V2-elementen van de lesbalk hebben in de release nergens een rechthoek en bestaan in het artefact niet.
// Gebruik: node tests/artifact/les-browser.mjs <release.html> <land.html>   (exit 0/1)
// Playwright komt van een bestaande installatie (require('playwright')); geen dependency van het project. Seed en klok als in browser-smoke.mjs.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {boot} from '../characterization/support.mjs';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
// BL-073b crit. 8a: met `--release-twice` is het tweede bestand ook een release (determinisme): de controles die alleen voor het artefact gelden vervallen.
const TWICE = process.argv.includes('--release-twice');
const [releasePath, landPath] = process.argv.slice(2).filter(a => !a.startsWith('--')).map(p => p && resolve(p));
if (!releasePath || !landPath) { console.error('gebruik: node tests/artifact/les-browser.mjs <release.html> <land.html>'); process.exit(2); }

const W = {chapterId: 'city1', kind: 'write', roundPaused: false};
const FORMATS = [[1440, 900], [1080, 810], [810, 1080], [390, 844], [900, 700]]; // de laatste telt alleen voor het dock (crit. 9)
const SEED = 0x70f0, NOW = Date.UTC(2026, 10, 10, 12);
const SEED_JS = `(()=>{let seed=${SEED};Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const D=Date,NOW=${NOW};Date=class extends D{constructor(...a){super(...(a.length?a:[NOW]));}static now(){return NOW;}};})();`;
const PROFILE = JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'});
const sha = buf => createHash('sha256').update(buf).digest('hex');
const problems = [];
const fail = message => { problems.push(message); console.error('FOUT: ' + message); };
const ok = message => console.log('ok   ' + message);

// Beginopslag: city1 met `stage` lessen af, opgebouwd met de echte V2-kern in jsdom (geen met de hand getypte JSON).
async function startStorage(stage) {
  const a = await boot(null);
  a.ev(`TopoRoute.record(state.route,'city1').stage=${stage};state.route=TopoRoute.restore(state.route,ROUTE_CHAPTERS);persist()`);
  const value = a.storage()['topo-italie-v3'];
  a.close();
  return {'topo-nino-profile-v1': PROFILE, 'topo-nino-intro-v1': 'done', 'topo-italie-v3': value};
}
const GO_ON = () => { const e = [...document.querySelectorAll('.v3Panel .v3Actions button')].find(e => e.offsetParent); if (e) e.click(); return !!e; };
const GO_TAB = tab => ({arg: tab, fn: tab => { TOPO_V3.go(tab); return true; }});
const START_EXAM = () => { const b = document.querySelector('.v3View-toets .v3Start'); if (!b || b.disabled) return false; b.click(); return true; };
const PRACTICE_POINT = () => { TOPO_V3.shell.practice('point', 'city2'); return true; };
const START_DISCOVER = () => { startRouteLesson('city1', 'discover'); return true; };
const ANSWER_OK = () => { if (state.questionMode === 'point') chooseMapPlace(state.current); else { document.querySelector('#answer').value = state.current.name; document.querySelector('#check').click(); } return true; };
const ROUND_ON = () => { const b = document.querySelector('#finishScreen button.primary'); if (b) b.click(); return !!b; };
const STEP = stage => ({fn: stage => { const e = document.querySelector(`.v3LesBar .v3LesStep[data-stage="${stage}"]`); if (e) e.click(); return !!e; }, arg: stage});
const ANSWER = good => ({arg: good, fn: good => {
  const input = document.querySelector('#answer');
  input.value = good ? state.current.name : 'verkeerde naam';
  document.querySelector('#check').click();
  return true;
}});
const NEXT = () => { document.querySelector('#next').click(); return true; };
const START_GOLD = () => { startRouteLesson('city1', 'gold'); return true; };
const WHERE = () => ({chapterId: state.route.active?.chapterId ?? null, kind: state.route.active?.kind ?? null, roundPaused: roundPaused === true,
  mode: state.mode, answered: state.answered, ok: state.route.active?.lastAnswer?.ok ?? null, done: state.route.active?.done ?? null,
  fresh: state.route.active?.result?.newlyCompleted ?? null, goldEarned: state.route.active?.result?.goldEarned ?? null});
// BL-073b crit. 9: de elementen die alleen in V2 bestonden. Per selector het aantal elementen en het aantal rechthoeken (0 = nergens zichtbaar).
const GONE_SELS = ['#routeLessonBar', '#routeBack', '#routeLessonTitle', '#routeLessonIntro', '#routeLessonCount', '#routeLessonProgress', '#lessonReward', '#lessonRewardText', '#lessonArt', '.ninoLesson', '#type', '.mapTools>strong'];
const GONE = sels => Object.fromEntries(sels.map(sel => { const els = [...document.querySelectorAll(sel)]; return [sel, {n: els.length, rects: els.reduce((t, e) => t + e.getClientRects().length, 0)}]; }));
const DOCK = () => { const d = document.getElementById('routeMapDock'); return d ? d.getClientRects().length : null; };

// BL-073b: de vijf nieuwe schermen: [beginopslag-stage, naam, verwachte toestand, stappen].
const ONLY = process.env.LES_ONLY; // alleen voor het zoeken van fouten: een deel van de naam van één nieuw scherm
const EXTRA = [
  [3, 'toetsvraag', {mode: 'exam', answered: false, roundPaused: false}, async (act, page) => { await act(GO_TAB('toets'), 'tab Toets'); await page.waitForTimeout(300); await act(START_EXAM, 'Start toets'); await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000}); }],
  [3, 'vrij aanwijzen', {mode: 'point', answered: false, roundPaused: false}, async (act, page) => { await act(PRACTICE_POINT, 'vrij aanwijzen'); await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000}); }],
  [0, 'resultaat Ontdekken', {mode: 'route', chapterId: 'city1', kind: 'discover', done: true, roundPaused: false}, async (act, page) => { await act(GO_ON, 'Ga verder'); await act(START_DISCOVER, 'start Ontdekken'); for (let n = 0; n < 6; n++) { await act(NEXT, 'volgende'); await page.waitForTimeout(200); } }],
  [2, 'resultaat Namen schrijven met stempel', {mode: 'route', chapterId: 'city1', kind: 'write', done: true, fresh: true, roundPaused: false}, async (act, page) => { await act(GO_ON, 'Ga verder'); await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000}); for (let n = 0; n < 6; n++) { await act(ANSWER_OK, 'antwoord'); await page.waitForTimeout(200); await act(NEXT, 'volgende'); await page.waitForTimeout(300); } await page.waitForSelector('.earnedMoment', {timeout: 10000}); }],
  [3, 'resultaat goud verdiend', {mode: 'route', chapterId: 'city1', kind: 'gold', done: true, goldEarned: true, roundPaused: false}, async (act, page) => { await act(GO_ON, 'Ga verder'); await act(START_GOLD, 'start goud'); await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000}); for (let n = 0; n < 12; n++) { if (n === 6) { await act(ROUND_ON, 'Volgende ronde'); await page.waitForTimeout(300); } await act(ANSWER_OK, 'antwoord'); await page.waitForTimeout(200); await act(NEXT, 'volgende'); await page.waitForTimeout(300); } await page.waitForTimeout(1500); }]
];
const tabs = {}; // per bestand: formaat -> metingen op de tabs
async function run(file) {
  const out = {};
  tabs[file] = {};
  const browser = await chromium.launch();
  try {
    for (const [w, h] of (process.env.LES_ONLY ? FORMATS.slice(0, 1) : FORMATS)) {
      const screens = [];
      for (const [stage, names] of [[2, ['schrijven', 'fout antwoord', 'goed antwoord', 'sprong naar Aanwijzen']], [3, ['goudvraag', 'pauze na 6 vragen']]]) {
        const ctx = await browser.newContext({viewport: {width: w, height: h}, reducedMotion: 'reduce', deviceScaleFactor: 1});
        const storage = STORAGES[stage];
        await ctx.addInitScript(store => { for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v); }, storage);
        await ctx.addInitScript({content: SEED_JS});
        const page = await ctx.newPage();
        const errors = [];
        page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
        page.on('pageerror', e => errors.push('pageerror: ' + e.message));
        page.on('dialog', d => d.accept());
        await page.goto(pathToFileURL(file).href);
        await page.waitForSelector('html.v3Ready', {state: 'attached', timeout: 60000});
        await page.waitForTimeout(500);
        const shot = async (name, want) => {
          await page.waitForTimeout(400);
          const where = await page.evaluate(WHERE);
          for (const [k, v] of Object.entries(want)) if (where[k] !== v) throw Error(`${w}x${h}: scherm "${name}": ${k} is ${where[k]}, verwacht ${v}`);
          screens.push({name, errors: errors.splice(0), dock: await page.evaluate(DOCK), gone: await page.evaluate(GONE, GONE_SELS), where, shot: await page.screenshot()});
        };
        const act = async (f, what) => { const [fn, arg] = typeof f === 'function' ? [f, undefined] : [f.fn, f.arg]; if (!(await page.evaluate(fn, arg))) throw Error(`${w}x${h}: ${what} niet gevonden`); };
        await act(GO_ON, 'Ga verder');
        if (stage === 3) await act(START_GOLD, 'start goud');
        await page.waitForFunction(() => document.querySelector('#prompt')?.textContent?.trim(), null, {timeout: 30000});
        await shot(names[0], stage === 2 ? {chapterId: 'city1', kind: 'write', roundPaused: false} : {chapterId: 'city1', kind: 'gold', roundPaused: false});
        if (stage === 2) {
          await act(ANSWER(false), 'fout antwoord'); await shot(names[1], W);
          await act(NEXT, 'volgende'); await page.waitForTimeout(300);
          await act(ANSWER(true), 'goed antwoord'); await shot(names[2], W);
          await act(STEP('point'), 'stap Aanwijzen'); await shot(names[3], {chapterId: 'city1', kind: 'point', roundPaused: false});
        } else {
          for (let n = 0; n < 6; n++) {
            await act(ANSWER(true), 'antwoord'); await page.waitForTimeout(200);
            await act(NEXT, 'volgende'); await page.waitForTimeout(300);
          }
          await shot(names[1], {chapterId: 'city1', kind: 'gold', roundPaused: true});
        }
        await ctx.close();
      }
      // BL-073b: schermen 7-11, elk in een eigen context (eigen beginopslag), en de tabs (alleen meting).
      for (const [stage, name, want, steps] of EXTRA) {
        if (ONLY && !name.includes(ONLY)) continue;
        const ctx = await browser.newContext({viewport: {width: w, height: h}, reducedMotion: 'reduce', deviceScaleFactor: 1});
        await ctx.addInitScript(store => { for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v); }, STORAGES[stage]);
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
        try { await steps(act, page); } catch (e) { throw Error(`${w}x${h}: scherm "${name}": ${e.message.split('\n')[0]}; toestand ${JSON.stringify(await page.evaluate(WHERE))}`); }
        await page.waitForTimeout(600);
        const where = await page.evaluate(WHERE);
        for (const [k, v] of Object.entries(want)) if (where[k] !== v) throw Error(`${w}x${h}: scherm "${name}": ${k} is ${where[k]}, verwacht ${v}`);
        screens.push({name, errors: errors.splice(0), dock: await page.evaluate(DOCK), gone: await page.evaluate(GONE, GONE_SELS), where, shot: await page.screenshot()});
        await ctx.close();
      }
      {
        const ctx = await browser.newContext({viewport: {width: w, height: h}, reducedMotion: 'reduce', deviceScaleFactor: 1});
        await ctx.addInitScript(store => { for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v); }, STORAGES[3]);
        await ctx.addInitScript({content: SEED_JS});
        const page = await ctx.newPage();
        page.on('dialog', d => d.accept());
        await page.goto(pathToFileURL(file).href);
        await page.waitForSelector('html.v3Ready', {state: 'attached', timeout: 60000});
        await page.waitForTimeout(500);
        tabs[file][`${w}x${h}`] = [];
        for (const tab of ['reis', 'oefenen', 'toets', 'voortgang']) {
          await page.evaluate(GO_TAB(tab).fn, tab); await page.waitForTimeout(300);
          tabs[file][`${w}x${h}`].push({tab, gone: await page.evaluate(GONE, GONE_SELS)});
        }
        await ctx.close();
      }
      out[`${w}x${h}`] = screens;
    }
  } finally { await browser.close(); }
  return out;
}

const STORAGES = {0: await startStorage(0), 2: await startStorage(2), 3: await startStorage(3)};
try {
  const rel = await run(releasePath), land = await run(landPath);
  let pairs = 0;
  for (const key of Object.keys(rel)) {
    const main = key !== '900x700';
    if (rel[key].length !== 11 || land[key].length !== 11) fail(`${key}: verwacht 11 schermen, release ${rel[key].length}, land ${land[key].length}`);
    for (const [n, r] of rel[key].entries()) {
      const l = land[key][n], tag = `${key} scherm ${n + 1} (${r.name})`;
      for (const [name, x] of [['release', r], ['land', l]]) {
        if (x.errors.length) fail(`${tag} ${name}: ${x.errors.length} fouten, bv. ${x.errors[0]}`); else ok(`${tag} ${name}: 0 console-errors en 0 pageerrors`);
      }
      if (r.dock !== 0) fail(`${tag} release: #routeMapDock heeft ${r.dock} rechthoeken, verwacht 0`); else ok(`${tag} release: #routeMapDock heeft 0 rechthoeken`);
      if (!TWICE && l.dock !== null) fail(`${tag} land: #routeMapDock bestaat (${l.dock}), verwacht null`); else ok(`${tag} land: #routeMapDock bestaat niet`);
      // BL-073b crit. 9: release 0 rechthoeken (uitzondering: #routeLessonCount staat tijdens goud in #ninoGoldHead), land 0 elementen.
      for (const sel of GONE_SELS) {
        const goldCount = sel === '#routeLessonCount' && r.where.kind === 'gold' && !r.where.done;
        if (r.gone[sel].rects !== 0 && !goldCount) fail(`${tag} release: ${sel} heeft ${r.gone[sel].rects} rechthoeken, verwacht 0`);
        if (!TWICE && l.gone[sel].n !== 0) fail(`${tag} land: ${sel} bestaat (${l.gone[sel].n}), verwacht 0`);
      }
      if (!r.shot.equals(l.shot)) fail(`${tag}: screenshots verschillen (${r.shot.length} tegen ${l.shot.length} bytes)`);
      else { if (main) pairs++; ok(`${tag}: screenshots byte-gelijk (${l.shot.length} bytes, sha256 ${sha(l.shot).slice(0, 16)})`); }
    }
  }
  console.log(`${pairs} gelijke paren in de vier hoofdformaten (verwacht 44)`);
  if (pairs !== 44) fail(`aantal gelijke paren ${pairs}, verwacht 44`);
  // BL-073b crit. 9: ook op de tabs Reis, Oefenen, Toets en Voortgang.
  let tabChecks = 0;
  for (const [name, source] of [['release', releasePath], ['land', landPath]]) {
    for (const [key, list] of Object.entries(tabs[source])) for (const {tab, gone} of list) for (const sel of GONE_SELS) {
      tabChecks++;
      if (name === 'release' ? gone[sel].rects !== 0 : !TWICE && gone[sel].n !== 0) fail(`${key} tab ${tab} ${name}: ${sel} ${name === 'release' ? 'heeft ' + gone[sel].rects + ' rechthoeken' : 'bestaat (' + gone[sel].n + ')'}, verwacht 0`);
    }
  }
  console.log(`${tabChecks} tabmetingen (elementen x tabs x formaten x bron) gecontroleerd`);
} catch (e) { fail('uitzondering: ' + e.stack); }
console.log(problems.length ? `${problems.length} probleem/problemen` : 'alles groen');
process.exit(problems.length ? 1 : 0);
