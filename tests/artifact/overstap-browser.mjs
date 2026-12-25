// BL-074 (crit. 7-10): echte browser (Chromium) op release-HTML (R) en land-HTML (L), bediend over één http-herkomst (127.0.0.1, vrije poort):
// reload, overstap R <-> L, browser afsluiten en opnieuw starten, Wis voortgang, en echte reservekopieën (download, bestandsveld, bevestigingsdialoog).
// Gebruik: node tests/artifact/overstap-browser.mjs <release.html> <land.html> [--kopieen <map>]   (exit 0/1)
// Met --kopieen blijven de echt gedownloade kopieën in die map staan (voor tests/artifact/backup-check.mjs).
// Playwright komt van een bestaande installatie (require('playwright')); geen dependency van het project. Klok en seed als in browser-smoke.mjs (via addInitScript).
// Beginopslag wordt NOOIT via addInitScript gezet (dat draait bij elke navigatie opnieuw en maakt een reload-test waardeloos): één keer op /leeg.html van dezelfde herkomst.
import {createRequire} from 'node:module';
import {resolve, join} from 'node:path';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync, mkdtempSync, mkdirSync, rmSync, existsSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const args = process.argv.slice(2);
const kopieenAt = args.indexOf('--kopieen');
const kopieenDir = kopieenAt >= 0 ? resolve(args[kopieenAt + 1] || '') : null;
const [releasePath, landPath] = args.filter((a, i) => !a.startsWith('--') && (kopieenAt < 0 || i !== kopieenAt + 1)).map(p => p && resolve(p));
if (!releasePath || !landPath || (kopieenAt >= 0 && !args[kopieenAt + 1])) { console.error('gebruik: node tests/artifact/overstap-browser.mjs <release.html> <land.html> [--kopieen <map>]'); process.exit(2); }

const VIEWPORT = {width: 1080, height: 810};
const SEED = 0x70f0, NOW = Date.UTC(2026, 10, 10, 12);
const SEED_JS = `(()=>{let seed=${SEED};Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const D=Date,NOW=${NOW};Date=class extends D{constructor(...a){super(...(a.length?a:[NOW]));}static now(){return NOW;}};})();`;
const profileOf = name => JSON.stringify({schema: 1, name, coverColor: 'riviera', favoritePizza: 'margherita'});
const P = 'topo-italie-v3', E = 'topo-v3-toetsen-v1', LANDS = 'topo-lands-v1', PREV = 'topo-lands-v1-vorige';
const sha = buf => createHash('sha256').update(buf).digest('hex');

// ---------- één herkomst: beide bestanden op dezelfde poort
const FILES = {'/release.html': releasePath, '/land.html': landPath};
const KNOWN = new Set([...Object.keys(FILES), '/leeg.html', '/favicon.ico']);
const requestLog = [];
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  requestLog.push(`${req.method} ${req.url}`);
  if (FILES[path]) { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(readFileSync(FILES[path])); }
  if (path === '/leeg.html') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end('<!doctype html><title>leeg</title>'); }
  if (path === '/favicon.ico') { res.statusCode = 204; return res.end(); }
  res.statusCode = 404; res.end();
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const URL_R = ORIGIN + '/release.html', URL_L = ORIGIN + '/land.html', URL_LEEG = ORIGIN + '/leeg.html';

const TMP = mkdtempSync(join(tmpdir(), 'bl074-browser-'));
if (kopieenDir) mkdirSync(kopieenDir, {recursive: true});
const problems = [], consoleErrors = [], pageErrors = [], unknownRequests = [], dialogs = [];
const fail = message => { problems.push(message); console.error('FOUT: ' + message); };
const ok = message => console.log('ok   ' + message);

// ---------- browserhulp
let profileSeq = 0;
// Een eigen profielmap per scenario; opnieuw openen met dezelfde map = "browser afsluiten en opnieuw starten".
async function open(dir, label) {
  const ctx = await chromium.launchPersistentContext(dir, {viewport: VIEWPORT, deviceScaleFactor: 1, reducedMotion: 'reduce', acceptDownloads: true});
  await ctx.addInitScript({content: SEED_JS});
  const page = ctx.pages()[0] || await ctx.newPage();
  const mode = {dialog: 'accept'};
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(`${label}: ${m.text()}`); });
  page.on('pageerror', e => pageErrors.push(`${label}: ${e.message}`));
  page.on('request', r => { const u = r.url(); if (/^https?:/.test(u) && (!u.startsWith(ORIGIN + '/') || !KNOWN.has(new URL(u).pathname))) unknownRequests.push(`${label}: ${u}`); });
  page.on('dialog', d => { dialogs.push(`${label}: ${d.type()} ${d.message()}`); return mode.dialog === 'accept' ? d.accept() : d.dismiss(); });
  return {ctx, page, mode, label};
}
const newDir = name => join(TMP, `${++profileSeq}-${name}`);
async function ready(page) { await page.waitForSelector('html.v3Ready', {state: 'attached', timeout: 60000}); await page.waitForTimeout(300); }
async function go(b, url) { await b.page.goto(url); await ready(b.page); }
// Beginopslag: één keer op een lege pagina van dezelfde herkomst.
async function seed(b, name, extra = {}) {
  await b.page.goto(URL_LEEG);
  await b.page.evaluate(([entries]) => { for (const [k, v] of entries) localStorage.setItem(k, v); }, [Object.entries({'topo-nino-profile-v1': profileOf(name), 'topo-nino-intro-v1': 'done', ...extra})]);
}
const nav = (page, tab) => page.evaluate(tab => { const e = [...document.querySelectorAll('button.v3NavItem')].find(e => e.offsetParent && e.textContent.trim().startsWith(tab)); if (e) e.click(); return !!e; }, tab);

// ---------- spelen met de echte UI
const ANSWER = () => { if (state.questionMode === 'point') chooseMapPlace(state.current); else { document.querySelector('#answer').value = state.current.name; document.querySelector('#check').click(); } };
const NEXT = () => { const n = document.querySelector('#next'); if (n) n.click(); return !!n; };
async function answerAndNext(page) {
  await page.waitForFunction(() => typeof state !== 'undefined' && state.current && state.answered === false, null, {timeout: 30000});
  await page.evaluate(ANSWER);
  await page.waitForFunction(() => state.answered === true || document.querySelector('#finishScreen')?.offsetParent, null, {timeout: 30000});
  await page.evaluate(NEXT);
  await page.waitForTimeout(80);
}
// Toets: Eilanden, Namen schrijven, alles; alle antwoorden goed.
async function playExam(page) {
  const before = await page.evaluate(() => TOPO_V3.toets.load().length);
  await page.evaluate(() => {
    TOPO_V3.go('toets');
    const q = s => document.querySelector(`section[aria-labelledby="v3ToetsHoofdstukken"] ${s}`);
    if (q('[data-group="all"]').getAttribute('aria-pressed') !== 'true') q('[data-group="all"]').click();
    q('[data-group="all"]').click(); q('[data-group="islands"]').click();
    document.querySelector('section[aria-labelledby="v3ToetsVorm"] [data-value="write"]').click();
    document.querySelector('section[aria-labelledby="v3ToetsLengte"] [data-value="0"]').click();
    document.querySelector('.v3View-toets .v3Start').click();
  });
  await page.waitForFunction(() => state.mode === 'exam', null, {timeout: 30000});
  const total = await page.evaluate(() => state.examTotal);
  for (let n = 0; n < total; n++) await answerAndNext(page);
  await page.waitForFunction(b => TOPO_V3.toets.load().length > b, before, {timeout: 30000});
}
// Oefenen: 3 vragen (Namen schrijven), goed beantwoord.
async function playPractice(page, count = 3) {
  const before = await page.evaluate(() => progressSnapshot().good);
  await page.evaluate(() => { TOPO_V3.go('oefenen'); document.querySelector('.v3View-oefenen [data-form="write"]').click(); document.querySelector('.v3View-oefenen .v3Start').click(); });
  for (let n = 0; n < count; n++) await answerAndNext(page);
  await page.waitForFunction(([b, c]) => progressSnapshot().good >= b + c, [before, count], {timeout: 30000});
}

// ---------- stand
async function stand(page) {
  const s = await page.evaluate(() => ({origin: location.origin, core: typeof TopoCore, progress: progressSnapshot(), exams: TOPO_V3.toets.load(), profile: TopoProfile.current()}));
  await nav(page, 'Voortgang'); await page.waitForTimeout(250);
  s.text = await page.evaluate(() => (document.querySelector('.v3View-voortgang')?.innerText) || '');
  return s;
}
const core = s => ({progress: s.progress, exams: s.exams, profile: s.profile, text: s.text});
// Wacht op de verwachte stand (met tijdslimiet): de tekst "teruggezet" is geen bewijs (valkuil 2).
async function standIs(page, want, label, ms = 20000) {
  const end = Date.now() + ms; let s;
  for (;;) {
    s = await stand(page);
    try { assert.deepEqual(core(s), core(want)); return s; } catch (e) { if (Date.now() > end) throw new Error(`${label}: ${String(e.message).split('\n').slice(0, +(process.env.DIFFLINES || 4)).join(' | ')}`); }
    await page.waitForTimeout(300);
  }
}
const zero = s => s.progress.good === 0 && s.progress.pizzas === 0 && s.progress.slices === 0 && s.exams.length === 0;
// Gespiegeld (alleen L): lands.it geeft exact de oude sleutels.
async function mirroredL(page) {
  return page.evaluate(([P, E, LANDS]) => {
    const raw = localStorage.getItem(LANDS);
    if (raw === null) return false;
    const it = JSON.parse(raw).lands.it;
    return JSON.stringify(it.progress) === localStorage.getItem(P) && (it.exams === null ? localStorage.getItem(E) === null : JSON.stringify(it.exams) === localStorage.getItem(E));
  }, [P, E, LANDS]);
}
const storageOf = page => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
// Controle op één stap: herkomst, kern (R undefined, L object), en gespiegeld in L.
async function verify(b, which, want, label) {
  const s = await standIs(b.page, want, label);
  assert.equal(s.origin, ORIGIN, `${label}: herkomst`);
  assert.equal(s.core, which === 'L' ? 'object' : 'undefined', `${label}: typeof TopoCore`);
  if (which === 'L') assert.equal(await mirroredL(b.page), true, `${label}: L gespiegeld`);
  ok(label);
  return s;
}

// ---------- scenario's
async function scenario(name, fn) {
  if (process.env.ONLY && !name.startsWith(process.env.ONLY)) return;
  const started = Date.now();
  try { await fn(); console.log(`==== ${name}: ok (${Math.round((Date.now() - started) / 1000)} s)`); }
  catch (e) { fail(`${name}: ${String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')}`); console.error(`==== ${name}: FOUT`); }
}

await scenario('B1-B3 reload, overstap, browser opnieuw starten', async () => {
  const dir = newDir('b1');
  let b = await open(dir, 'B1');
  try {
    await seed(b, 'Ada'); await go(b, URL_L);
    await playExam(b.page); await playPractice(b.page, 3);
    const s1 = await stand(b.page);
    assert.ok(s1.progress.good > 0 && s1.exams.length > 0, 'B1: er is echt gespeeld');
    assert.equal(await mirroredL(b.page), true, 'B1: gespiegeld vóór de reload');
    await b.page.reload(); await ready(b.page);
    await verify(b, 'L', s1, 'B1 reload');
    // B2
    await go(b, URL_R); await verify(b, 'R', s1, 'B2 R ziet de stand van L');
    await playPractice(b.page, 3); await playExam(b.page);
    const s2 = await stand(b.page);
    assert.ok(s2.progress.good > s1.progress.good && s2.exams.length > s1.exams.length, 'B2: doorspelen verhoogt good en toetsuitslagen');
    await go(b, URL_L); await verify(b, 'L', s2, 'B2 terug naar L');
    // B3
    await b.ctx.close();
    b = await open(dir, 'B3');
    await go(b, URL_L); await verify(b, 'L', s2, 'B3 browser opnieuw gestart');
    await go(b, URL_R); await verify(b, 'R', s2, 'B3 R na herstart');
  } finally { await b.ctx.close().catch(() => {}); }
});

await scenario('B4 Wis voortgang in L', async () => {
  const b = await open(newDir('b4'), 'B4');
  try {
    await seed(b, 'Ada'); await go(b, URL_L);
    await playExam(b.page); await playPractice(b.page, 3);
    const played = await stand(b.page); assert.ok(!zero(played));
    await nav(b.page, 'Instellingen'); await b.page.waitForTimeout(250);
    await b.page.click('#resetAll'); await b.page.waitForTimeout(500);
    const wiped = await stand(b.page); assert.ok(zero(wiped), 'B4: na wissen 0 voortgang en 0 uitslagen');
    assert.equal(await mirroredL(b.page), true, 'B4: L gespiegeld na wissen');
    // Basislijn = wat L van schijf leest. (In het geheugen houdt L na het wissen een lege route zonder hoofdstukken; na het laden zijn ze er: zelfde inhoud, andere weergave.)
    await go(b, URL_L); const base = await verify(b, 'L', await stand(b.page), 'B4 L na wissen, nieuwe start'); assert.ok(zero(base), 'B4: nog steeds leeg');
    await go(b, URL_R); const inR = await verify(b, 'R', base, 'B4 R na wissen in L'); assert.ok(zero(inR));
    await go(b, URL_L); const again = await verify(b, 'L', base, 'B4 L na R'); assert.ok(zero(again), 'B4: niets komt terug');
  } finally { await b.ctx.close().catch(() => {}); }
});

await scenario('B5 L speelt, R wist, L', async () => {
  const b = await open(newDir('b5'), 'B5');
  try {
    await seed(b, 'Ada'); await go(b, URL_L);
    await playExam(b.page); await playPractice(b.page, 3);
    const played = await stand(b.page);
    await go(b, URL_R); await verify(b, 'R', played, 'B5 R ziet het spel van L');
    await nav(b.page, 'Instellingen'); await b.page.waitForTimeout(250);
    await b.page.click('#resetAll'); await b.page.waitForTimeout(500);
    const wiped = await stand(b.page); assert.ok(zero(wiped), 'B5: R wist alles');
    await go(b, URL_L); const inL = await stand(b.page); assert.ok(zero(inL), 'B5: gewiste voortgang en uitslagen komen niet terug in L');
    await verify(b, 'L', inL, 'B5 L na wissen in R');
    await go(b, URL_R); await verify(b, 'R', inL, 'B5 R na L');
  } finally { await b.ctx.close().catch(() => {}); }
});

await scenario('B6 oude sleutels verwijderd', async () => {
  const b = await open(newDir('b6'), 'B6');
  try {
    await seed(b, 'Ada'); await go(b, URL_L);
    await playExam(b.page); await playPractice(b.page, 3);
    const played = await stand(b.page);
    await b.page.evaluate(([P, E]) => { localStorage.removeItem(P); localStorage.removeItem(E); }, [P, E]);
    assert.equal(await b.page.evaluate(([P, E]) => [localStorage.getItem(P), localStorage.getItem(E)], [P, E]).then(a => a.join()), ',', 'B6: oude sleutels weg');
    await go(b, URL_L); await verify(b, 'L', played, 'B6 L herstelt uit topo-lands-v1');
    assert.equal(await b.page.evaluate(([P, E]) => [localStorage.getItem(P) !== null, localStorage.getItem(E) !== null], [P, E]).then(a => a.join()), 'true,true', 'B6: oude sleutels teruggezet');
    await go(b, URL_R); await verify(b, 'R', played, 'B6 R na herstel');
  } finally { await b.ctx.close().catch(() => {}); }
});

// ---------- reservekopieën: echte download en echt bestandsveld
const COPIES = [];
async function download(b, tag) {
  await nav(b.page, 'Instellingen'); await b.page.waitForTimeout(250);
  const [dl] = await Promise.all([b.page.waitForEvent('download', {timeout: 30000}), b.page.click('#exportProgress')]);
  const name = dl.suggestedFilename();
  assert.match(name, /^topo-voortgang-\d{4}-\d{2}-\d{2}\.json$/, `${tag}: bestandsnaam`);
  const dest = join(kopieenDir || TMP, `${tag}-${name}`);
  await dl.saveAs(dest);
  COPIES.push({tag, dest, name});
  return dest;
}
async function restore(b, file, answer = 'accept') {
  b.mode.dialog = answer;
  await nav(b.page, 'Instellingen'); await b.page.waitForTimeout(250);
  const before = dialogs.length;
  const [chooser] = await Promise.all([b.page.waitForEvent('filechooser', {timeout: 30000}), b.page.click('#importProgress')]);
  await chooser.setFiles(file);
  await b.page.waitForTimeout(800);
  b.mode.dialog = 'accept';
  return dialogs.length - before;
}
async function copyScenario(name, from, to, fromUrl, toUrl, tag) {
  await scenario(name, async () => {
    const a = await open(newDir(tag + '-bron'), tag + ' bron');
    let source, file;
    try {
      await seed(a, 'Ada'); await go(a, fromUrl);
      await playExam(a.page); await playPractice(a.page, 3);
      source = await stand(a.page);
      file = await download(a, `${from}-${tag}`);
      assert.equal(JSON.parse(readFileSync(file, 'utf8')).app, 'topo-italie');
    } finally { await a.ctx.close().catch(() => {}); }
    const t = await open(newDir(tag + '-doel'), tag + ' doel');
    try {
      await seed(t, 'Bobbie'); await go(t, toUrl);
      await playPractice(t.page, 3);
      const own = await stand(t.page);
      assert.notDeepEqual(core(own).progress, core(source).progress, `${tag}: doel heeft een andere stand`);
      assert.notDeepEqual(own.profile, source.profile, `${tag}: doel heeft een ander profiel`);
      const asked = await restore(t, file);
      assert.equal(asked, 1, `${tag}: de bevestigingsdialoog verscheen één keer`);
      await standIs(t.page, source, `${tag} stand na terugzetten`);
      await t.page.reload(); await ready(t.page);
      await verify(t, to, source, `${tag} na reload`);
      await go(t, fromUrl); await verify(t, from, source, `${tag} overstap naar ${from}`);
      await go(t, toUrl); await verify(t, to, source, `${tag} terug naar ${to}`);
    } finally { await t.ctx.close().catch(() => {}); }
  });
}
await copyScenario('B7 kopie uit R terugzetten in L', 'R', 'L', URL_R, URL_L, 'B7');
await copyScenario('B8 kopie uit L terugzetten in R', 'L', 'R', URL_L, URL_R, 'B8');

await scenario('B9 nee bij de bevestiging en een ongeldig bestand', async () => {
  const a = await open(newDir('b9-bron'), 'B9 bron');
  let file;
  try { await seed(a, 'Ada'); await go(a, URL_R); await playExam(a.page); await playPractice(a.page, 3); file = await download(a, 'R-B9'); } finally { await a.ctx.close().catch(() => {}); }
  const t = await open(newDir('b9-doel'), 'B9 doel');
  try {
    await seed(t, 'Bobbie'); await go(t, URL_L); await playPractice(t.page, 3);
    await go(t, URL_L);
    const before = await storageOf(t.page), own = await stand(t.page);
    assert.ok(JSON.parse(before).some(([k]) => k === LANDS), 'B9: topo-lands-v1 aanwezig vóór');
    const asked = await restore(t, file, 'dismiss');
    assert.equal(asked, 1, 'B9: de dialoog verscheen en is geannuleerd');
    assert.equal(await storageOf(t.page), before, 'B9: nee = volledige localStorage byte-gelijk');
    assert.doesNotMatch(await t.page.evaluate(() => document.querySelector('#backupStatus').textContent), /^Je voortgang is teruggezet/);
    await standIs(t.page, own, 'B9 stand na nee');
    // ongeldig bestand via het echte bestandsveld
    const bad = join(TMP, 'ongeldig.json'); writeFileSync(bad, JSON.stringify({app: 'ander', version: 1, progress: {schema: 3}}));
    const askedBad = await restore(t, bad);
    assert.equal(askedBad, 0, 'B9: bij een ongeldig bestand geen dialoog');
    assert.equal(await storageOf(t.page), before, 'B9: ongeldig bestand = localStorage byte-gelijk');
    assert.match(await t.page.evaluate(() => document.querySelector('#backupStatus').textContent), /Terugzetten lukte niet/);
    const junk = join(TMP, 'geen.json'); writeFileSync(junk, 'dit is geen json');
    await restore(t, junk);
    assert.equal(await storageOf(t.page), before, 'B9: geen JSON = localStorage byte-gelijk');
    ok('B9 nee en ongeldig');
  } finally { await t.ctx.close().catch(() => {}); }
});

// ---------- crit. 9: (b) de server levert de bestanden onveranderd, (c) WebKit
for (const [url, path] of [[URL_R, releasePath], [URL_L, landPath]]) {
  const got = Buffer.from(await (await fetch(url)).arrayBuffer());
  if (sha(got) !== sha(readFileSync(path))) fail(`sha256 van wat de server levert wijkt af voor ${path}`); else ok(`server levert ${url.slice(ORIGIN.length)} sha256 ${sha(got)}`);
}
for (const entry of requestLog) { const [, url] = entry.split(' '); if (!KNOWN.has(url.split('?')[0])) unknownRequests.push('server: ' + entry); }
const webkitExe = (() => { try { const p = require('playwright').webkit.executablePath(); return existsSync(p) ? p : null; } catch { return null; } })();
const webkitDriver = spawnSync('which', ['WebKitWebDriver']).status === 0 && existsSync('/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser');
// Er is bewust geen WebKit-runner in de repo zolang hij hier niet getest kan worden.
console.log(`WebKit: niet getest (${webkitExe ? 'Playwright-WebKit aanwezig, maar dit script heeft geen geteste WebKit-runner' : webkitDriver ? 'alleen de WebKitGTK-driver aanwezig, geen geteste runner in dit script' : 'geen Playwright-WebKit en geen WebKitWebDriver/MiniBrowser in deze omgeving'})`);

if (consoleErrors.length) fail(`console-errors: ${consoleErrors.length}: ${consoleErrors.slice(0, 3).join(' | ')}`);
if (pageErrors.length) fail(`pageerrors: ${pageErrors.length}: ${pageErrors.slice(0, 3).join(' | ')}`);
if (unknownRequests.length) fail(`onbekende http-verzoeken: ${unknownRequests.length}: ${unknownRequests.slice(0, 3).join(' | ')}`);
console.log(`console-errors ${consoleErrors.length}, pageerrors ${pageErrors.length}, onbekende http-verzoeken ${unknownRequests.length}, verzoeken ${requestLog.length}, dialogen ${dialogs.length}`);
if (kopieenDir) for (const c of COPIES) console.log(`kopie ${c.tag}: ${c.dest}`);
server.close();
rmSync(TMP, {recursive: true, force: true});
const exit = problems.length ? 1 : 0;
console.log(exit ? `FAIL: ${problems.length} probleem/problemen` : 'PASS');
process.stdout.write('', () => process.exit(exit));
