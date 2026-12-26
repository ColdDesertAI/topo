// BL-083 (crit. 7, 9, 10 en het conceptlabel van crit. 6): de Franse land-HTML heeft geen Italiaanse beelden meer, de vlag klopt, en goedgekeurde
// beelden komen alleen uit data (build.beelden + art.json). Eerst `npm run build:land` en `npm run build:land -- fr`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {applyCandidate} from '../../src/compat/candidate.mjs';
import {applyLandShell} from '../../src/compat/land-shell.mjs';
import {buildLand} from '../../src/build/land.mjs';

const ROOT = new URL('../../', import.meta.url);
const text = path => readFileSync(new URL(path, ROOT), 'utf8');
const bytes = path => readFileSync(new URL(path, ROOT));
const sha = b => createHash('sha256').update(b).digest('hex');
const MANIFEST = 'src/lands/fr/manifest.json', BASE = 'src/lands/it/manifest.json', ART = 'src/lands/fr/art.json';
const IT = text('output/lands/it/index.html'), FR = text('output/lands/fr/index.html');

const between = (html, a, b, keep = 0) => { const i = html.indexOf(a); assert.ok(i >= 0, `markering ontbreekt: ${a.trim()}`); const j = html.indexOf(b, i + a.length); assert.ok(j > i, `eindmarkering ontbreekt: ${b.trim()}`); return html.slice(i + a.length, j + keep); };
const decode = uri => { const m = String(uri).match(/^data:[^;,]+(;base64)?,(.*)$/s); assert.ok(m, 'geen data-URI: ' + String(uri).slice(0, 40)); return m[1] ? Buffer.from(m[2], 'base64') : Buffer.from(decodeURIComponent(m[2])); };
// Alle beelden van een land-HTML onder hun sleutel (de 64 sleutels van het contract).
function beelden(html) {
  const scenes = JSON.parse(between(html, '\nwindow.TOPO_V3_SCENES=', ';window.TOPO_V3_RELIEF=')), art = JSON.parse(between(html, 'window.TOPO_V3_ART=', ';\n</script>\n<style>/* BEGIN TOPO V3 */'));
  const boek = JSON.parse(between(html, 'const NINO_V2_ART=', '}};\n', 2)), out = {};
  for (const [c, s] of Object.entries(scenes)) for (const k of ['kop', 'mini']) out[`scene.${c}.${k}`] = s[k];
  for (const k of ['bg01', 'bg02', 'bg03', 'bg04']) { out[`bg.${k}`] = art.bg[k]; out[`bgThumbs.${k}`] = art.bgThumbs[k]; }
  out['icons.stamp'] = art.icons.stamp; out['icons.postcard'] = art.icons.postcard;
  for (let n = 0; n < 11; n++) { out[`stamp${n}`] = boek[`stamp${n}`].src; out[`chapter${n}`] = boek[`chapter${n}`].src; }
  for (const k of ['sicilia', 'sardegna', 'venezia', 'napoli', 'cover', 'finalGold', 'arrival', 'arrivalScene']) out[k] = boek[k].src;
  out['route-panorama'] = between(html, '<div class="routeScene" aria-hidden="true"><img src="', '" width="1680"');
  out.schoolbladfoto = between(html, 'alt="Origineel gefotografeerd schoolblad" src="', '">');
  return {out, boek, scenes, art};
}
const alleHashes = html => { const set = new Set(); for (const m of html.matchAll(/data:image\/[a-z+.-]+;(?:base64,[A-Za-z0-9+/=]+|charset=[^,]*,[^"')\s]*)/g)) set.add(sha(decode(m[0]))); return set; };

test('crit 7: 64 sleutels zijn Italiaans in de Italiaanse land-HTML en komen 0x voor in de Franse', () => {
  const it = beelden(IT), fr = beelden(FR), keys = Object.keys(it.out);
  assert.equal(keys.length, 64, 'de 64 sleutels van het contract');
  const hashesIt = Object.fromEntries(keys.map(k => [k, sha(decode(it.out[k]))]));
  assert.equal(new Set(Object.values(hashesIt)).size, 64, 'elke Italiaanse sleutel is een eigen beeld');
  const hashesFr = alleHashes(FR);
  const lek = keys.filter(k => hashesFr.has(hashesIt[k]));
  assert.deepEqual(lek, [], 'Italiaanse beelden in de Franse HTML');
  for (const k of keys) assert.notEqual(sha(decode(fr.out[k])), hashesIt[k], k);
  // De Italiaanse bestandsnamen uit de beeldtabel staan ook nergens meer.
  const namen = Object.entries(it.boek).map(([, v]) => v.path && v.path.split('/').pop()).filter(Boolean).filter(n => /^(stamp-|chapter-\d|postcard-0[1-4]|passport-closed|arrivo|gold-esploratore|nino-arrival)/.test(n));
  assert.ok(namen.length >= 30, `bestandsnamen uit de Italiaanse tabel: ${namen.length}`);
  for (const n of namen) assert.ok(!FR.includes(n), `${n} staat nog in de Franse HTML`);
  assert.ok(!FR.includes('stamp-02-roma'));
});

test('crit 7: elk Frans beeld is een neutraal SVG met een eigen pad en sha256 in de beeldtabel', () => {
  const fr = beelden(FR);
  for (const [k, uri] of Object.entries(fr.out)) assert.match(uri, /^data:image\/svg\+xml;base64,/, k);
  for (const k of ['cover', 'finalGold', 'arrival', 'arrivalScene', 'sicilia', 'sardegna', 'venezia', 'napoli', ...Array.from({length: 11}, (_, n) => `stamp${n}`), ...Array.from({length: 11}, (_, n) => `chapter${n}`)]) {
    const e = fr.boek[k]; assert.match(e.path, /^neutraal\//, k); assert.equal(e.sha256, sha(decode(e.src)), `${k}: sha256 hoort bij het nieuwe beeld`);
  }
  assert.ok(!/stamp-0\d-/.test(JSON.stringify(Object.values(fr.boek).map(v => v.path))));
});

test('crit 8 (bron): 11 verschillende stempels met eigen nummer en titel uit route.json', () => {
  const route = JSON.parse(text('src/lands/fr/route.json')), fr = beelden(FR);
  assert.equal(new Set(route.map((_, n) => fr.out[`stamp${n}`])).size, 11);
  route.forEach((h, n) => {
    const svg = decode(fr.out[`stamp${n}`]).toString('utf8'), teksten = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
    assert.equal(teksten[0], String(n + 1), `stempel ${n}: nummer`);
    assert.equal(teksten.slice(1).join(' '), h.title.replace(/\s+/g, ' '), `stempel ${n}: titel`);
    assert.ok(/textLength=/.test(svg), 'tekst met vaste breedte');
  });
});

test('crit 9 (bron): de vlag is blauw, wit, rood in Frankrijk en onveranderd in Italië', () => {
  assert.ok(FR.includes('--v3-flag:linear-gradient(90deg,#0055a4 0 33.3%,#f4f1ea 0 66.6%,#ef4135 0)'));
  assert.ok(!FR.includes('#1f8a4c 0 33.3%'));
  assert.ok(IT.includes('--v3-flag:linear-gradient(90deg,#1f8a4c 0 33.3%,#f4f1ea 0 66.6%,#c8382c 0)'));
  assert.ok(!IT.includes('#0055a4 0 33.3%'));
});

// ── crit. 10: vervangen is alleen data ────────────────────────────────────────────────────────────────────────────────
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const PNG_URI = 'data:image/png;base64,' + png.toString('base64');
const slot = (name = 'a') => ({path: `assets/art/fr/slots/${name}.png`, sha256: sha(png)});
const shell = text('output/html/TOPO-V3-Italie.html');
const candidate = applyCandidate(shell, {manifest: MANIFEST, readText: text});
// Alles uit het geheugen: manifest en art.json worden vervangen, de afbeeldingen komen uit `files`.
function bouw({beelden: lijst, art, status, files = {}, bijManifest = m => m}) {
  const m = JSON.parse(text(MANIFEST));
  if (lijst === undefined) delete m.build.beelden; else m.build.beelden = lijst;
  if (status) m.status = status;
  const manifest = JSON.stringify(bijManifest(m));
  const readText = p => p === MANIFEST ? manifest : p === ART ? JSON.stringify(art ?? {schema: 1, rev: null, slots: {}}) : text(p);
  const readBytes = p => { if (p in files) return files[p]; if (p.startsWith('assets/art/fr/slots/')) throw Error('ENOENT ' + p); return bytes(p); };
  return {manifest, readText, readBytes};
}
const pas = o => { const io = bouw(o); return applyLandShell(candidate, {manifest: MANIFEST, base: BASE, readText: io.readText, readBytes: io.readBytes, readRev: () => { throw Error('geen rev'); }}); };
const FILES = {'assets/art/fr/slots/a.png': png, 'assets/art/fr/slots/b.png': png};
const ARTJSON = {schema: 1, rev: null, slots: {'scenes.city1.kop': slot('a'), 'art.boek.stamp1': slot('b'), 'art.bg.bg01': slot('a'), 'art.bg.bg02': slot('a'), 'art.bg.bg03': slot('a'), 'art.bg.bg04': slot('a'), 'art.bgThumbs.bg01': slot('a')}};
const basis = beelden(pas({beelden: []}));

test('crit 10 (a): twee goedgekeurde slots wijzigen alleen die twee beelden, de rest blijft neutraal', () => {
  const r = beelden(pas({beelden: ['scenes.city1.kop', 'art.boek.stamp1'], art: ARTJSON, files: FILES}));
  const veranderd = Object.keys(r.out).filter(k => r.out[k] !== basis.out[k]).sort();
  assert.deepEqual(veranderd, ['scene.city1.kop', 'stamp1']);
  assert.equal(r.out['scene.city1.kop'], PNG_URI); assert.equal(r.out.stamp1, PNG_URI);
  assert.equal(r.boek.stamp1.sha256, sha(png)); assert.equal(r.boek.stamp1.path, 'assets/art/fr/slots/b.png'); assert.equal(r.boek.stamp1.width, 1);
});

test('crit 10 (b): een groep ("art.bg.") wijzigt alle slots van die groep en niets anders', () => {
  const r = beelden(pas({beelden: ['art.bg.'], art: ARTJSON, files: FILES}));
  const veranderd = Object.keys(r.out).filter(k => r.out[k] !== basis.out[k]).sort();
  assert.deepEqual(veranderd, ['bg.bg01', 'bg.bg02', 'bg.bg03', 'bg.bg04']);
});

test('M14 / crit 10: gevulde slots in art.json zonder build.beelden geven niets (het neutrale beeld wint)', () => {
  const r = beelden(pas({beelden: [], art: ARTJSON, files: FILES}));
  assert.deepEqual(r.out, basis.out);
  assert.ok(!FR.includes(PNG_URI));
});

test('crit 10 (c): leeg slot, foute hash, onbekende naam, ontbrekend bestand en geen lijst zijn elk een fout', () => {
  assert.throws(() => pas({beelden: ['scenes.city2.kop'], art: ARTJSON, files: FILES}), /leeg in src\/lands\/fr\/art\.json/, 'leeg slot');
  assert.throws(() => pas({beelden: ['scenes.city1.kop'], art: {...ARTJSON, slots: {'scenes.city1.kop': {...slot('a'), sha256: '0'.repeat(64)}}}, files: FILES}), /sha256 klopt niet/, 'foute hash');
  assert.throws(() => pas({beelden: ['scenes.city1.kop'], art: ARTJSON, files: {}}), /onleesbaar|niet leesbaar/, 'onleesbaar');
  assert.throws(() => pas({beelden: ['art.bestaat.niet'], art: ARTJSON, files: FILES}), /onbekend slot of onbekende groep/, 'onbekende naam');
  assert.throws(() => pas({beelden: ['art.landmarks.'], art: ARTJSON, files: FILES}), /onbekend slot of onbekende groep/, 'groep zonder slots in de Franse build');
  assert.throws(() => pas({beelden: undefined}), /build\.beelden moet een lijst zijn/, 'geen lijst');
});

test('crit 10 (c): bij een fout wordt niets geschreven (buildLand: 0 write)', () => {
  const calls = {run: 0, write: 0};
  const io = bouw({beelden: ['scenes.city2.kop'], art: ARTJSON, files: FILES});
  const read = p => p === MANIFEST ? Buffer.from(io.manifest) : p === ART ? Buffer.from(JSON.stringify(ARTJSON)) : io.readBytes(p);
  assert.throws(() => buildLand(MANIFEST, {run: () => { calls.run++; }, write: () => { calls.write++; }, read, readRev: () => { throw Error('geen rev'); }}), /leeg in src\/lands\/fr\/art\.json/);
  assert.equal(calls.write, 0);
});

// ── het conceptlabel (crit. 6, bron) ───────────────────────────────────────────────────────────────────────────────────
test('crit 6 (bron): label Concept bij draft, weg bij live; geen vaste balk onderaan meer', () => {
  assert.ok(FR.includes("make('span','v3Concept','Concept')") && FR.includes('Concept: de Franse beelden volgen nog.'));
  assert.ok(!FR.includes('2147483647;background:#fff;color:#2a2440;padding:6px'), 'de oude vaste conceptbalk is weg');
  assert.ok(!/Concept Frankrijk: de beelden zijn nog van/.test(FR));
  const live = pas({status: 'live', beelden: []});
  assert.ok(!live.includes('v3Concept') && !live.includes('Concept: de Franse'), 'bij live is het label weg zonder codewijziging');
  const draft = pas({beelden: []});
  assert.ok(draft.includes("make('span','v3Concept','Concept')") && draft.includes('.v3Brand .v3Concept{'));
});

test('crit 6 (bron): buildLand schrijft bij live geen conceptbalk en bij draft geen vaste balk', () => {
  for (const status of ['draft', 'live']) {
    const written = {}, io = bouw({beelden: [], status});
    const r = buildLand(MANIFEST, {run: () => {}, write: (p, t) => { written[p] = t; }, read: p => p === MANIFEST ? Buffer.from(io.manifest) : bytes(p), readRev: () => { throw Error('geen rev'); }});
    const html = written[r.path]; assert.ok(html && html.length > 1e6);
    assert.ok(!/position:fixed;bottom:0;left:0;right:0/.test(html.replace(/\s+/g, ' ').match(/<aside[^>]*>Concept[^<]*<\/aside>/)?.[0] || ''), `${status}: geen vaste conceptbalk`);
    assert.equal(html.includes("make('span','v3Concept','Concept')"), status === 'draft');
  }
});
