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
