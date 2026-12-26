// BL-061b: validateLand: per regel R1-R12 een negatief geval, plus het echte manifest.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateLand} from '../../src/build/manifest.mjs';

const ROOT = new URL('../../', import.meta.url);
const real = path => readFileSync(new URL(path, ROOT));
const MANIFEST = 'src/lands/it/manifest.json';
const base = JSON.parse(real(MANIFEST).toString('utf8'));
const sha = b => createHash('sha256').update(b).digest('hex');

// Voert validateLand uit met een gewijzigd manifest en/of gewijzigde bestanden.
function run({manifest = x => x, files = {}} = {}) {
  const m = manifest(structuredClone(base));
  const read = path => {
    if (path === 'm.json') return JSON.stringify(m);
    if (path in files) { const v = typeof files[path] === 'function' ? files[path](real(path).toString('utf8')) : files[path]; if (v === null) throw new Error('ENOENT'); return v; }
    return real(path);
  };
  return validateLand('m.json', {read});
}
const rules = errors => [...new Set(errors.map(e => e.rule))];
// BL-069: R13 cases intentionally exercise validateLand, including the absent-art legacy path.
const artBytes = Buffer.from('fixture-image');
const oneArt = () => ({slots: {'art.bg.test': {path: 'assets/test.webp', sha256: sha(artBytes)}}});
const artErrors = art => run({manifest: m => { m.art = art; return m; }, files: {'assets/test.webp': artBytes}});
test('R13 valide sectie en optionele legacy art', () => {
  assert.deepEqual(artErrors(oneArt()), []);
  assert.deepEqual(run({manifest: m => { delete m.art; return m; }}), []);
});
for (const [label, change] of [
  ['geen object', () => null], ['slots leeg', a => { a.slots = {}; return a; }],
  ['ongeldige sleutel', a => { a.slots.bad = a.slots['art.bg.test']; delete a.slots['art.bg.test']; return a; }],
  ['extra veld', a => { a.slots['art.bg.test'].extra = 1; return a; }],
  ['pad met ..', a => { a.slots['art.bg.test'].path = 'assets/../test.webp'; return a; }],
  ['extensie', a => { a.slots['art.bg.test'].path = 'assets/test.svg'; return a; }],
  ['ontbrekend bestand', a => { a.slots['art.bg.test'].path = 'assets/absent.webp'; return a; }],
  ['hash mismatch', a => { a.slots['art.bg.test'].sha256 = '0'.repeat(64); return a; }],
  ['rev lengte', a => { a.slots['art.bg.test'].rev = 'abc'; return a; }],
  ['fallback type', a => { a.slots['art.bg.test'].fallback = 'yes'; return a; }],
  ['note type', a => { a.note = 7; return a; }],
  ['absolute path', a => { a.slots['art.bg.test'].path = '/assets/test.webp'; return a; }]
]) test('R13 precies één fout: ' + label, () => {
  const errors = artErrors(change(oneArt()));
  assert.equal(errors.length, 1);
  assert.equal(errors[0].rule, 'R13');
});
test('R13 rev via geïnjecteerde readRev', async () => {
  const {validateArt} = await import('../../src/build/manifest.mjs');
  const art = oneArt(), rev = 'a'.repeat(40); art.slots['art.bg.test'].rev = rev;
  assert.deepEqual(validateArt(art, {readRev: (r, p) => { assert.equal(r, rev); assert.equal(p, 'assets/test.webp'); return artBytes; }}), []);
});
const CATALOG = 'src/lands/it/catalog.js', REIS = 'src/lands/it/reis.js', ITEMS = 'src/v2/data/items.js';
// Past de catalogus aan en zet de itemshash mee recht waar nodig.
const catalog = fn => ({files: {[CATALOG]: s => fn(s)}});

test('het echte manifest heeft 0 fouten', () => assert.deepEqual(validateLand(MANIFEST), []));

test('R1 verplichte velden en typen', () => {
  for (const mut of [m => { delete m.schema; return m; }, m => { m.id = ''; return m; }, m => { m.counts.items = '45'; return m; }, m => { m.projection.width = 0; return m; }, m => { m.data = []; return m; }, m => { m.modules = 'x'; return m; }, m => { delete m.data[0].sha256; return m; }]) {
    assert.deepEqual(rules(run({manifest: mut})), ['R1']);
  }
  assert.deepEqual(rules(validateLand('x', {read: () => 'geen json'})), ['R1']);
});
test('R2 ontbrekend bestand', () => {
  assert.deepEqual(rules(run({files: {[CATALOG]: null}})), ['R2']);
  assert.deepEqual(rules(run({files: {[ITEMS]: null}})), ['R2']);
});
test('R3 sha256', () => {
  assert.deepEqual(rules(run({manifest: m => { m.data[0].sha256 = m.data[0].sha256.replace(/.$/, c => c === '0' ? '1' : '0'); return m; }})), ['R3']);
});
test('R4 item-IDs uniek en aantal', () => {
  assert.ok(rules(run({manifest: m => { m.counts.items = 44; return m; }})).includes('R4'));
  const dup = {[ITEMS]: s => s.replace('"id":"city-2"', '"id":"city-1"')};
  const m = run({files: dup, manifest: m => { m.data[0].sha256 = sha(real(ITEMS).toString('utf8').replace('"id":"city-2"', '"id":"city-1"')); return m; }});
  assert.ok(rules(m).includes('R4'));
});
test('R5 hoofdstukken', () => {
  assert.ok(rules(run({manifest: m => { m.counts.chapters = 10; return m; }})).includes('R5'));
  assert.ok(rules(run(catalog(s => s.replace("title: 'Rivieren'", "title: ''")))).includes('R5'));
  assert.ok(rules(run(catalog(s => s.replace("id: 'rivers'", "id: 'seas'")))).includes('R5'));
  assert.ok(rules(run(catalog(s => s.replace("itemIds: ['water-F', 'water-G']", 'itemIds: []')))).includes('R5'));
});
test('R6 onbekend item in hoofdstuk, GROUPS of NAME_ANCHORS', () => {
  assert.ok(rules(run(catalog(s => s.replace("'water-G'] }", "'water-Z'] }")))).includes('R6'));
  assert.ok(rules(run(catalog(s => s.replace("'water-G': [314, 344]", "'water-Z': [314, 344]")))).includes('R6'));
  assert.ok(rules(run({files: {[CATALOG]: s => s.replace(/(Object\.assign\(lands\.it.*?\{ CHAPTERS, )GROUPS/, "$1GROUPS: { rivers: ['nope'] }")}})).includes('R6'));
});
test('R7 elk item in precies één hoofdstuk', () => {
  assert.deepEqual(rules(run(catalog(s => s.replace("itemIds: ['area-a', 'area-b']", "itemIds: ['area-a']")))), ['R7']);
  assert.ok(rules(run(catalog(s => s.replace("itemIds: ['water-F', 'water-G']", "itemIds: ['water-F', 'water-G', 'area-a']")))).includes('R7'));
});
test('R8 GROUPS-sleutel is een hoofdstuk-ID', () => {
  assert.ok(rules(run({files: {[CATALOG]: s => s.replace(/(Object\.assign\(lands\.it.*?\{ CHAPTERS, )GROUPS/, "$1GROUPS: { bestaatniet: ['area-a'] }")}})).includes('R8'));
});
test('R9 ankers', () => {
  assert.deepEqual(rules(run(catalog(s => s.replace('[530, 940]', '[530, 1236]')))), ['R9']);
  assert.deepEqual(rules(run(catalog(s => s.replace('[530, 940]', '[530]')))), ['R9']);
  assert.deepEqual(rules(run(catalog(s => s.replace('[530, 940]', '[530, NaN]')))), ['R9']);
  assert.deepEqual(rules(run(catalog(s => s.replace('[530, 940]', '[-1, 940]')))), ['R9']);
});
test('R10 STOPS', () => {
  assert.deepEqual(rules(run({files: {[REIS]: s => s.replace(/STOPS: \[.*?\]/, "STOPS: ['Rome']")}})), ['R10']);
  assert.deepEqual(rules(run({files: {[REIS]: s => s.replace(/STOPS: \[.*?\]/, "STOPS: ['Rome', '']")}})), ['R10']);
  assert.deepEqual(rules(run({files: {[REIS]: s => s.replace(/STOPS: \[.*?\]/, 'STOPS: 5')}})), ['R10']);
});
test('R11 build.shell: script onder scripts/, env van strings, output onder output/', () => {
  const only = mut => rules(run({manifest: m => { mut(m); return m; }}));
  assert.deepEqual(only(m => { delete m.build; }), ['R11']);
  assert.deepEqual(only(m => { m.build.shell.script = 'scripts/bestaat-niet.mjs'; }), ['R11']);
  assert.deepEqual(only(m => { m.build.shell.script = 'src/build/land.mjs'; }), ['R11']);
  assert.deepEqual(only(m => { m.build.shell.script = 'scripts/../package.json'; }), ['R11']);
  assert.deepEqual(only(m => { m.build.shell.env = {TOPO_V3_RELEASE: 1}; }), ['R11']);
  assert.deepEqual(only(m => { m.build.shell.env = ['x']; }), ['R11']);
  assert.deepEqual(only(m => { m.build.shell.output = 'dist/x.html'; }), ['R11']);
  assert.deepEqual(only(m => { m.build.shell.output = 'output/../x.html'; }), ['R11']);
  assert.deepEqual(only(m => { m.build.shell.output = '/output/x.html'; }), ['R11']);
});
test('R12 STORAGE: bestaat, drie verschillende niet-lege sleutels, backup.app en een positieve backup.version', () => {
  const STORAGE = 'src/lands/it/storage.js';
  const edit = (from, to) => rules(run({files: {[STORAGE]: s => { assert.ok(s.includes(from), from); return s.replace(from, to); }}}));
  assert.deepEqual(edit('{ STORAGE }', '{}'), ['R12']);
  assert.deepEqual(edit("progress: 'topo-italie-v3'", "progress: ''"), ['R12']);
  assert.deepEqual(edit("legacy: 'topo-italie-v2'", "legacy: 'topo-italie-v3'"), ['R12']);
  assert.deepEqual(edit("exams: 'topo-v3-toetsen-v1'", "exams: 'topo-italie-v2'"), ['R12']);
  assert.deepEqual(edit("exams: 'topo-v3-toetsen-v1'", 'exams: 5'), ['R12']);
  assert.deepEqual(edit("app: 'topo-italie'", "app: ''"), ['R12']);
  assert.deepEqual(edit('version: 1', 'version: 0'), ['R12']);
  assert.deepEqual(edit('version: 1', 'version: 1.5'), ['R12']);
  assert.deepEqual(edit('version: 1', "version: '1'"), ['R12']);
  assert.deepEqual(edit('backup: { app', 'backupx: { app'), ['R12']);
  assert.deepEqual(rules(run({manifest: m => { m.modules = m.modules.filter(p => p !== STORAGE); return m; }})), ['R12']);
});

// BL-080 R14: build.base. Eigen helper op het Franse manifest (het Italiaanse heeft geen build.base).
const FR = 'src/lands/fr/manifest.json';
const fr = JSON.parse(real(FR).toString('utf8'));
function runFr({manifest = x => x, files = {}} = {}) {
  const m = manifest(structuredClone(fr));
  const read = path => {
    if (path === 'm.json') return JSON.stringify(m);
    if (path in files) { const v = typeof files[path] === 'function' ? files[path](real(path).toString('utf8')) : files[path]; if (v === null) throw new Error('ENOENT'); return v; }
    return real(path);
  };
  return validateLand('m.json', {read});
}
test('R14 het echte Franse manifest met build.base is geldig; het Italiaanse heeft er geen', () => {
  assert.deepEqual(runFr(), []);
  assert.equal(base.build.base, undefined);
});
test('R14 negatieve gevallen: base ontbreekt, ander pad, twee niveaus, ander data-stel, TEKST mist een veld, onbekende id\'s', () => {
  const r14 = errors => { assert.ok(errors.length > 0, 'verwacht een fout'); return rules(errors); };
  assert.deepEqual(r14(runFr({manifest: m => { m.build.base = 'src/lands/xx/manifest.json'; return m; }})), ['R14'], 'base bestaat niet');
  assert.deepEqual(r14(runFr({manifest: m => { m.build.base = '../it/manifest.json'; return m; }})), ['R14'], 'pad met ..');
  assert.deepEqual(r14(runFr({manifest: m => { m.build.base = 5; return m; }})), ['R14'], 'geen string');
  assert.deepEqual(r14(runFr({manifest: m => { m.build.base = 'm.json'; return m; }})), ['R14'], 'het manifest zelf of een pad buiten src/lands');
  assert.deepEqual(r14(runFr({manifest: m => { m.build.base = FR; return m; }})), ['R14'], 'base met zelf een build.base');
  assert.deepEqual(r14(runFr({files: {'src/lands/it/manifest.json': s => s.replace('"global": "CONTEXT_LAND"', '"global": "ANDERS"')}})), ['R14'], 'andere data-globals');
  assert.deepEqual(r14(runFr({files: {'src/lands/fr/boek.json': s => s.replace('"bronregel"', '"bronregel": "x", "extraveld"')}})), ['R14'], 'TEKST mist een veld van boek.json');
  assert.deepEqual(r14(runFr({files: {'src/lands/fr/tekst.js': s => s.replace('"area-monaco"', '"area-bestaatniet"')}})), ['R14'], 'onbekend item in kaartdata');
  assert.deepEqual(r14(runFr({files: {'src/lands/fr/tekst.js': s => s.replace('"seas",\n                "volcanoes"', '"seas",\n                "bestaatniet"')}})), ['R14'], 'onbekend hoofdstuk in omgeving');
});

// BL-083 R14: build.beelden is de lijst van goedgekeurde beeldslots of groepen; verplicht bij build.base, mag leeg zijn.
test('R14 build.beelden: lege lijst en geldige slots of groepen zijn goed', () => {
  assert.deepEqual(runFr({manifest: m => { m.build.beelden = []; return m; }}), []);
  assert.deepEqual(runFr({manifest: m => { m.build.beelden = ['scenes.city1.kop', 'art.boek.stamp1', 'art.bg.']; return m; }}), []);
});
test('R14 build.beelden: ontbrekend, geen lijst, ongeldige of dubbele regels zijn een fout', () => {
  const r14 = errors => { assert.ok(errors.length > 0, 'verwacht een fout'); return rules(errors); };
  assert.deepEqual(r14(runFr({manifest: m => { delete m.build.beelden; return m; }})), ['R14'], 'ontbreekt');
  assert.deepEqual(r14(runFr({manifest: m => { m.build.beelden = 'art.bg.'; return m; }})), ['R14'], 'geen lijst');
  for (const slecht of ['', 5, '../art.bg.bg01', 'assets/x.png', 'art', 'art.bg.bg01.extra.meer.nog', '__proto__.x.y', 'art.bg..bg01'])
    assert.deepEqual(r14(runFr({manifest: m => { m.build.beelden = [slecht]; return m; }})), ['R14'], `ongeldige regel ${JSON.stringify(slecht)}`);
  assert.deepEqual(r14(runFr({manifest: m => { m.build.beelden = ['art.bg.bg01', 'art.bg.bg01']; return m; }})), ['R14'], 'dubbel');
});
