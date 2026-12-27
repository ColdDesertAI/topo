// BL-080 (crit. 3-4): de tweede patchlaag (src/compat/land-shell.mjs) is gesneden en op slot.
// Elke `from` komt uit de bron, staat precies 1x in de Italiaanse shell (na de kandidaatkern) en 0x na de patch; elke `to` precies 1x.
// Het slotbestand (land-shell.lock.json) legt per patch naam, bestand en sha256 van `from` en `to` vast; een nieuwe of gewijzigde patch
// vraagt een bewuste wijziging van het slotbestand in dezelfde diff (UPDATE_LOCK=1 node --test tests/core/land-shell.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {applyCandidate} from '../../src/compat/candidate.mjs';
import {applyLandShell, landPatches, frameWindows} from '../../src/compat/land-shell.mjs';
import {buildLand} from '../../src/build/land.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
const sha = text => createHash('sha256').update(text).digest('hex');
const MANIFEST = 'src/lands/fr/manifest.json', BASE = 'src/lands/it/manifest.json';
const LOCK = new URL('land-shell.lock.json', import.meta.url);

// De Italiaanse shell na de kandidaatkern: wat buildLand aan applyLandShell geeft. Eigen bouw van de shell (zelfde script als het manifest).
execFileSync(process.execPath, ['scripts/build-v3-preview.mjs'], {cwd: new URL('.', ROOT).pathname, env: {...process.env, TOPO_V3_RELEASE: '1'}, stdio: 'ignore'});
const shell = read('output/html/TOPO-V3-Italie.html');
const candidate = applyCandidate(shell, {manifest: MANIFEST, readText: read});
const record = [];
const result = applyLandShell(candidate, {manifest: MANIFEST, base: BASE, readText: read, record});

test('elke patch: from 1x voor, 0x na, to 1x na (applyLandShell zelf controleert dit per patch)', () => {
  assert.ok(record.length > 100, `aantal patches: ${record.length}`);
  assert.equal(new Set(record.map(r => r.name)).size, record.length, 'elke patch heeft een eigen naam');
  for (const r of record) assert.notEqual(r.from, r.to, `${r.name}: from en to verschillen`);
});

test('de patches zijn een zuivere functie van de bron en het manifest', () => {
  const again = applyLandShell(candidate, {manifest: MANIFEST, base: BASE, readText: read});
  assert.equal(sha(again), sha(result));
});

test('slotbestand: naam, bestand en sha256 van from en to per patch', () => {
  const now = record.map((r, n) => ({n: n + 1, name: r.name, fromSha256: sha(r.from), toSha256: sha(r.to), fromBytes: Buffer.byteLength(r.from)}));
  if (process.env.UPDATE_LOCK === '1') writeFileSync(LOCK, JSON.stringify(now, null, 1) + '\n');
  const lock = JSON.parse(readFileSync(LOCK, 'utf8'));
  assert.equal(lock.length, now.length, `aantal patches ${now.length} tegen slot ${lock.length}`);
  for (const [n, entry] of now.entries()) assert.deepEqual(entry, lock[n], `patch ${n + 1} (${entry.name}) wijkt af van het slot`);
});

test('een ontbrekende from stopt de bouw (geen stille overslag)', () => {
  const patches = landPatches({manifest: MANIFEST, base: BASE, readText: read}).filter(p => !p.dynamic);
  for (const p of [patches[5], patches[40], patches.at(-1)]) {
    const kapot = candidate.replace(p.from, () => '');
    assert.throws(() => applyLandShell(kapot, {manifest: MANIFEST, base: BASE, readText: read}), /from must occur exactly once before/, p.name);
  }
});

test('een teken in een to maakt het slot rood', () => {
  const lock = JSON.parse(readFileSync(LOCK, 'utf8'));
  const mutated = sha(record[10].to + ' ');
  assert.notEqual(mutated, lock[10].toSha256);
});

test('BL-080 herstel: de paneel-patches (P) staan erin en alleen in de Franse shell', () => {
  const names = record.map(r => r.name);
  for (const n of ['P-reis-reserve', 'P-aanwijzen-balk', 'P-reis-paneel']) assert.ok(names.includes(n), n);
  const css = record.find(r => r.name === 'P-reis-paneel').to;
  assert.ok(css.includes('--v3-fit-bottom:190px') && css.includes('.v3Rows .v3Name{font-size:16px}'));
  assert.ok(!candidate.includes('BL-080 P:'), 'de Italiaanse bron bevat de Franse paneelregels niet');
});

test('de uitvoer bevat geen Italiaanse kaart-id\'s, reliëf of landmarks meer (steekproef; de browsertest doet de rest)', () => {
  const kaal = result.replace(/data:[a-z/+-]+;base64,[A-Za-z0-9+/=]+/g, 'DATAURI');
  assert.ok(!kaal.includes('topo-italie-v3'), 'geen topo-italie-v3');
  assert.ok(!kaal.includes('data-reference-id="city-'), 'geen Italiaanse voorbeeldkaart');
  assert.ok(!/window\.TOPO_V3_RELIEF=\{/.test(kaal), 'geen reliëflagen');
  assert.ok(kaal.includes('window.TOPO_V3_RELIEF=null'));
  assert.ok(!kaal.includes('romeLens hidden'), 'geen Rome-lens');
});

test('frameWindows: korte, unieke vensters buiten commentaar', () => {
  const t = 'a{w:890;h:1235}/* 890 */ // 1235\nb{x:890}';
  const ws = frameWindows(t, {margin: 3});
  assert.ok(ws.every(w => t.split(w).length === 2));
  assert.ok(ws.join('').includes('890') && !ws.some(w => w.includes('/* 890')));
});

test('buildLand zonder build.base voor een manifest met andere data: duidelijke fout, 0 run, 0 write', () => {
  const m = JSON.parse(read(MANIFEST));
  delete m.build.base;
  const calls = {run: 0, write: 0};
  const io = {run: () => { calls.run++; }, write: () => { calls.write++; }, read: p => p === 'm.json' ? JSON.stringify(m) : readFileSync(new URL(p, ROOT))};
  assert.throws(() => buildLand('m.json', io), /geen build\.base/);
  assert.deepEqual(calls, {run: 0, write: 0});
});

test('buildLand: een onbekend land of een kapot manifest geeft 0 run en 0 write', () => {
  const calls = {run: 0, write: 0};
  const io = {run: () => { calls.run++; }, write: () => { calls.write++; }, read: p => readFileSync(new URL(p, ROOT))};
  assert.throws(() => buildLand('src/lands/xx/manifest.json', io), /R1/);
  assert.deepEqual(calls, {run: 0, write: 0});
});

test('M12: build.base in het Italiaanse manifest laat de bouw falen of de uitvoer veranderen', () => {
  const m = JSON.parse(read(BASE));
  m.build.base = MANIFEST;
  const lek = JSON.stringify(m);
  const calls = {run: 0, write: 0};
  const io = {run: () => { calls.run++; }, write: () => { calls.write++; }, read: p => p === 'm.json' ? lek : readFileSync(new URL(p, ROOT))};
  assert.throws(() => buildLand('m.json', io), /R14|R2|R3|R4/);
  assert.equal(calls.write, 0);
});

// ── BL-083: lesbalken, conceptlabel, vlag, neutrale beelden en goedgekeurde beelden ────────────────────────────────────────────────
test('BL-083: de nieuwe patches staan erin en elk heeft een naam', () => {
  const names = record.map(r => r.name);
  for (const n of ['P-camera-herpas', 'V-vlag', 'C-conceptlabel', 'N-scenes', 'N-beeldkaart', 'N-boek', 'N-aankomst-data', 'N-panorama', 'N-schoolfoto']) assert.ok(names.includes(n), n);
  const css = record.find(r => r.name === 'P-reis-paneel').to;
  for (const stuk of ['[data-focus-task=discover]{--aw-h:104px}', '[data-focus-task=write]{--aw-h:132px}', '[data-focus-task=learn]{--lb-h:72px}', '.v3Brand .v3Concept{']) assert.ok(css.includes(stuk), stuk);
  assert.ok(!candidate.includes('BL-083 P:') && !candidate.includes('v3Concept'), 'de Italiaanse bron bevat de Franse regels niet');
});

test('BL-083: het conceptlabel is er alleen bij status draft (live: geen patch en geen CSS, zonder codewijziging)', () => {
  const m = JSON.parse(read(MANIFEST)); m.status = 'live';
  const live = landPatches({manifest: 'm.json', base: BASE, readText: p => p === 'm.json' ? JSON.stringify(m) : read(p)});
  assert.ok(!live.some(p => p.name === 'C-conceptlabel'));
  assert.ok(!live.find(p => p.name === 'P-reis-paneel').to.includes('v3Concept'));
  const draft = landPatches({manifest: MANIFEST, base: BASE, readText: read});
  assert.ok(draft.some(p => p.name === 'C-conceptlabel'));
});

test('BL-083: de uitvoer bevat geen Italiaanse vlag, geen Italiaanse stempelnaam en geen oude conceptbalk', () => {
  assert.ok(result.includes('--v3-flag:linear-gradient(90deg,#0055a4 0 33.3%,#f4f1ea 0 66.6%,#ef4135 0)'));
  assert.ok(!result.includes('stamp-02-roma') && !result.includes('esploratore'));
  assert.ok(!/Concept Frankrijk: de beelden zijn nog van/.test(result));
});

test('BL-083: de Italiaanse shell na de kandidaatkern verandert niet door de nieuwe patches (alleen Franse patches)', () => {
  for (const n of ['P-camera-herpas', 'V-vlag', 'C-conceptlabel', 'N-schoolfoto']) { const r = record.find(x => x.name === n); assert.ok(candidate.includes(r.from), `${n}: from staat 1x in de Italiaanse bron`); assert.ok(!candidate.includes(r.to) || r.to.length < 80, `${n}: to staat niet in de Italiaanse bron`); }
});

test('BL-083 W en R: patches, rivierdikte-regels en Reis-stijl staan in de bouw, alleen Frans', () => {
  const names = record.map(r => r.name);
  for (const n of ['W-rivierdikte', 'R-reis-omgeving', 'R-terrein']) assert.ok(names.includes(n), n);
  const css = record.find(r => r.name === 'P-reis-paneel').to;
  for (const stuk of ['svg[data-rivieren="dun"] path.lineTarget:not(.activeTarget){stroke-width:3.2px!important}', 'svg[data-rivieren="dik"] path.lineTarget:not(.activeTarget){stroke-width:4.8px!important}', 'path.lineTarget.activeTarget{stroke-width:9px!important}', 'stroke-width:2.5px!important', 'path.lineTarget:not(.v3Hit){clip-path:url(#v3m-italyClip)}', 'use[href$="lakeGeometry"]']) assert.ok(css.includes(stuk), stuk);
  // de dikte volgt het hoofdstuk (kind: river uit de data), nooit de vraag
  const w = record.find(r => r.name === 'W-rivierdikte').to;
  assert.ok(w.includes("i.kind === 'river'") && !w.includes('state.current'), 'dikte uit de data, niet uit de huidige vraag');
  assert.ok(!candidate.includes('BL-083 W') && !candidate.includes('data-rivieren'), 'de Italiaanse bron bevat de Franse regels niet');
});

test('BL-084 T: de toetsenbord-patches staan erin, alleen in de Franse shell', () => {
  const names = record.map(r => r.name);
  assert.ok(names.includes('T-kb-attribuut'));
  const js = record.find(r => r.name === 'T-kb-attribuut');
  assert.ok(js.to.includes('dataset.frKb=String(') && js.to.includes("state.questionMode==='write'"));
  assert.ok(!candidate.includes('dataset.frKb'), 'de Italiaanse bron kent data-fr-kb niet');
  const css = record.find(r => r.name === 'P-reis-paneel').to;
  assert.ok(css.includes('[data-fr-kb=true] .mapCard{top:calc(var(--focus-vv-top,0px) + 8px)!important'), 'kaartruimte krimpt tot het zichtbare vak');
  assert.ok(css.includes('[data-fr-kb=true] #focusAnswerSheet{top:calc(var(--focus-vv-top,0px) + var(--focus-vv-height,100svh) - var(--aw-h) - 8px)!important'), 'de balk staat boven het toetsenbord');
});

test('BL-084 B, S en L: vaste balk bij Aanwijzen, pagina bovenaan na Volgende ronde, grotere leerlingtekst', () => {
  const names = record.map(r => r.name);
  assert.ok(names.includes('S-pauze-bovenaan'));
  const s = record.find(r => r.name === 'S-pauze-bovenaan');
  assert.ok(s.to.includes('renderRouteTask();window.scrollTo(0,0)'));
  assert.ok(!candidate.includes('BL-084 S'), 'de Italiaanse bron krijgt de terugschuif niet');
  const css = record.find(r => r.name === 'P-reis-paneel').to;
  assert.ok(css.includes('[data-focus-task=point] #focusAnswerSheet{box-sizing:border-box;height:var(--aw-h);min-height:var(--aw-h)'), 'B: Aanwijzen heeft een vaste hoogte');
  assert.ok(css.includes('[data-focus-task=point] #focusAnswerSheet #message{grid-area:1/1;'), 'B: de melding staat op de plaats van de vraag');
  assert.ok(css.includes('[data-focus-task=point] #focusAnswerSheet #prompt{grid-area:1/1;font-size:22px'), 'L: vraag 22 px');
  assert.ok(css.includes('#message{grid-area:1/1;margin:0;padding:8px 10px;min-height:40px;box-sizing:border-box;font-size:20px'), 'L en regie P2-4: melding 20 px, strook >= 40 px');
  assert.ok(css.includes('[data-focus-task=discover] #focusAnswerSheet #prompt{font-size:28px') && css.includes('#focusLearnBar #learnPrompt{font-size:28px'), 'L: leerwoord 28 px');
});

test('BL-084 K: de knoppenrij van Aanwijzen staat vanaf 1280 px in de marge naast de kaart', () => {
  const css = record.find(r => r.name === 'P-reis-paneel').to;
  assert.ok(css.includes('@media (min-width:1280px) and (min-aspect-ratio:8/5) and (min-height:900px){\n body.v3Les[data-v3-menu="1"][data-focus-shell=true][data-focus-task=point] .mapTools{position:absolute;left:0;top:0'));
  assert.ok(!css.includes('@media (min-width:1280px){\n body.v3Les'), 'regie P2-1: geen K-regel meer op alleen breedte');
  assert.ok(css.includes('.ninoGoldRound[data-focus-task=point] #focusAnswerSheet #quiz>.buttons{grid-row:1 / span 2;align-self:center}'), 'regie P2-2: Volgende over beide rijen in goud aanwijzen');
});

test('BL-084 regie P1-1 en P1-2: toetsenbord toont heel Frankrijk (zoom terug na sluiten), vaste schermmaat voor stippen', () => {
  const k = record.find(r => r.name === 'K-camera-toetsenbord');
  assert.ok(k && k.to.includes("dataset.frKb === 'true'") && k.to.includes('kbSaved'), 'P1-1: camera-patch');
  assert.ok(!candidate.includes('kbSaved'), 'de Italiaanse bron krijgt de camera-patch niet');
  const t = record.find(r => r.name === 'T-kb-attribuut').to;
  assert.ok(t.includes('--fr-px'), 'P1-2: schaal per schermpixel');
  const css = record.find(r => r.name === 'P-reis-paneel').to;
  assert.ok(css.includes('circle.activeTarget{r:calc(7.5px*var(--fr-px,1))') && css.includes('svg#map text{display:none'), 'P1-2: stip 15 px, geen landnamen');
});
